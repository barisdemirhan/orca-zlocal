import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { useNow } from '@/lib/window-activity/use-now'
import { isEditableTarget } from '@/lib/text-input/focus/editable-target'
import { AgentHubListPane } from './AgentHubListPane'
import {
  AgentHubListColumn,
  agentHubListRowWorktreeKey,
  type AgentHubListShow,
  type AgentHubShownSection
} from './AgentHubListColumn'
import { agentHubListRowPasses, childRowKeys, matchesPane } from './agent-hub-list-search'
import type { AgentHubCardControl } from './AgentHubAttentionCard'
import type { AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import type { AgentHubOpenRequest } from './AgentHubPanel'
import { registerAgentHubSelectedTarget } from './agent-hub-active-target'
import { mirrorBotChat } from './agent-hub-bot-mirror'
import { laterAgentHubInboxEntry } from './agent-hub-inbox-later'
import type { AgentHubInboxItem, AgentHubInboxModel } from './agent-hub-inbox-model'
import {
  agentHubListAsks,
  buildAgentHubListSections,
  type AgentHubListRow,
  type AgentHubListSectionId
} from './agent-hub-list-model'
import type { AgentHubLists } from './agent-hub-lists'
import { nearestAgentHubRowKey } from './agent-hub-nearest-row'
import {
  paneTargetFromTerminalRow,
  type AgentHubLocation,
  type AgentHubPaneTarget
} from './agent-hub-pane-target'
import { useAgentHubSleepingTargetTest } from './agent-hub-pane-sleep'
import {
  agentHubRequestPresentation,
  type AgentHubRequestPresentation
} from './agent-hub-request-presentation'
import type { AgentHubGroupNode } from './agent-hub-terminal-tree'
import { agentHubPopoutKeys } from './AgentHubPanelFooter'
import type { AgentHubThreadActions } from './AgentHubPanelSections'
import { threadItem, threadTarget, useScrollSelectedAgentHubRow } from './use-agent-hub-panel-items'
import { useAgentHubHostFilter } from './use-agent-hub-host-filter'
import { useAgentHubHostLabels } from './use-agent-hub-host-labels'
import { useAgentHubSurfaceSetting } from './use-agent-hub-surface-setting'
import { openBotSettingsPage } from '../bots/bot-settings-open'
import type { AgentHubRequestBase } from '../../../../shared/agent-hub-requests'

const NARROW_PX = 700
const IDLE_PREVIEW = 6
/** The list layout: one sectioned list on the left, the selected row's detail on the right. */
export function AgentHubListPanel({
  lists,
  inbox,
  tree,
  locationOf,
  rootRef,
  onJump,
  onPopout,
  onMarkRead,
  onClose,
  initialPaneKey = null,
  requestPresentationOf
}: {
  lists: AgentHubLists
  inbox: AgentHubInboxModel
  tree: readonly AgentHubGroupNode[]
  locationOf: (target: Pick<AgentHubPaneTarget, 'worktree' | 'repo'>) => AgentHubLocation
  rootRef: React.RefObject<HTMLDivElement | null>
  onJump: (request: AgentHubOpenRequest) => void
  onPopout: (request: AgentHubOpenRequest) => void
  onMarkRead: (paneKeys: string[]) => void
  onClose: () => void
  initialPaneKey?: string | null
  requestPresentationOf?: (
    host: string,
    request: AgentHubRequestBase
  ) => AgentHubRequestPresentation
}): React.JSX.Element {
  const now = useNow(30_000)
  const showShells = useAgentHubSurfaceSetting('agentHubListShowShells')
  const isSleeping = useAgentHubSleepingTargetTest()
  const hostLabels = useAgentHubHostLabels()
  const hostFilter = useAgentHubHostFilter(tree, () => undefined)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<AgentHubCardControl>(null)
  const [query, setQuery] = useState('')
  const [show, setShow] = useState<AgentHubListShow>('all')
  const [viewOpen, setViewOpen] = useState(false)
  const [foldOverrides, setFoldOverrides] = useState<ReadonlyMap<AgentHubListSectionId, boolean>>(
    new Map()
  )
  const [idleExpanded, setIdleExpanded] = useState(false)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [narrow, setNarrow] = useState(false)
  const [paneOpen, setPaneOpen] = useState(false)

  useEffect(() => {
    const root = rootRef.current
    if (!root) {
      return
    }
    const observer = new ResizeObserver(([entry]) =>
      setNarrow((entry?.contentRect.width ?? NARROW_PX) < NARROW_PX)
    )
    observer.observe(root)
    return () => observer.disconnect()
  }, [rootRef])

  const presentationOf =
    requestPresentationOf ??
    ((host: string, request: AgentHubRequestBase) =>
      agentHubRequestPresentation(useAppStore.getState(), [], host, request, locationOf))

  const asks = useMemo(() => agentHubListAsks(inbox), [inbox])
  const workingKeys = useMemo(() => new Set(lists.working.map((t) => t.paneKey)), [lists.working])
  const workerKeys = useMemo(() => childRowKeys(tree), [tree])
  const raw = useMemo(
    () =>
      buildAgentHubListSections({
        tree,
        asks,
        workingKeys,
        isSleeping: (row) => isSleeping(paneTargetFromTerminalRow(row)),
        includeShells: showShells
      }),
    [tree, asks, workingKeys, isSleeping, showShells]
  )

  const trimmed = query.trim().toLowerCase()
  const searching = trimmed !== ''
  const filtersOn = show !== 'all' || hostFilter.value !== null
  const filtered = useMemo(
    () =>
      raw.map((section) => ({
        id: section.id,
        rows: section.rows.filter((row) =>
          agentHubListRowPasses(row, { show, host: hostFilter.value, trimmed, locationOf })
        )
      })),
    [raw, show, hostFilter.value, trimmed, locationOf]
  )

  const shown = useMemo<AgentHubShownSection[]>(
    () =>
      filtered.map(({ id, rows }) => {
        const folded = !searching && (foldOverrides.get(id) ?? id === 'sleep')
        const capped = id === 'wait' && !searching && !idleExpanded && rows.length > IDLE_PREVIEW
        // An unread result is what the dock counts, so the preview never hides one.
        const kept = capped ? rows.filter((row, at) => at < IDLE_PREVIEW || row.unread) : rows
        return {
          id,
          total: rows.length,
          rows: kept,
          folded,
          hiddenCount: rows.length - kept.length
        }
      }),
    [filtered, searching, foldOverrides, idleExpanded]
  )
  const visibleRows = useMemo(
    () => shown.flatMap((section) => (section.folded ? [] : section.rows)),
    [shown]
  )
  const allRows = useMemo(() => filtered.flatMap((section) => section.rows), [filtered])
  const allKeys = useMemo(() => allRows.map((row) => row.key), [allRows])
  const askKeys = useMemo(
    () => filtered.find((section) => section.id === 'ask')?.rows.map((row) => row.key) ?? [],
    [filtered]
  )
  const selectedRow = allRows.find((row) => row.key === selectedKey) ?? null

  const previousKeys = useRef<readonly string[]>(allKeys)
  useEffect(() => {
    const before = previousKeys.current
    previousKeys.current = allKeys
    setSelectedKey((current) => {
      if (current !== null && allKeys.includes(current)) {
        return current
      }
      if (current === null) {
        const initial = initialPaneKey
          ? allRows.find((row) => matchesPane(row, initialPaneKey))?.key
          : undefined
        return initial ?? askKeys[0] ?? allKeys[0] ?? null
      }
      // Answered or gone: the next ask first, else whatever now stands where the row stood.
      return askKeys[0] ?? nearestAgentHubRowKey(before, allKeys, current) ?? allKeys[0] ?? null
    })
  }, [allKeys, allRows, askKeys, initialPaneKey])

  const selectedTarget = selectedRow?.terminal
    ? paneTargetFromTerminalRow(selectedRow.terminal)
    : threadTarget(selectedRow?.thread ?? null)
  useEffect(() => registerAgentHubSelectedTarget(selectedTarget), [selectedTarget])
  useScrollSelectedAgentHubRow(rootRef, selectedKey)

  const openRequest = (row: AgentHubListRow, popout: boolean): void => {
    if (row.terminal) {
      const request = { target: paneTargetFromTerminalRow(row.terminal), thread: row.thread }
      ;(popout ? onPopout : onJump)(request)
    } else if (row.entry) {
      openInboxEntry(row.entry, popout)
    }
  }
  const openInboxEntry = (entry: AgentHubInboxItem, popout: boolean): void => {
    const { payload } = entry
    if (payload.type === 'thread' || payload.type === 'finished') {
      const item = threadItem(payload.thread)
      ;(popout ? onPopout : onJump)({ target: item.target, thread: item.thread })
    } else if (payload.type === 'bot-item') {
      void mirrorBotChat(payload.bot, payload.item.chat.id)
    }
  }
  const threadActions: AgentHubThreadActions = {
    locationOf,
    isSelected: (thread) => thread.paneKey === selectedRow?.thread?.paneKey,
    onJump: (thread) => onJump(threadItem(thread)),
    onOpen: (thread) => onJump(threadItem(thread)),
    onPopout: (thread) => onPopout(threadItem(thread))
  }
  const context: AgentHubInboxEntryContext = {
    now,
    popoutKeys: agentHubPopoutKeys(),
    actions: threadActions,
    presentationOf,
    onMarkRead,
    onLater: (entry) => laterAgentHubInboxEntry(entry, onMarkRead),
    onOpenEntry: openInboxEntry,
    onOpenBotPage: (bot) => {
      openBotSettingsPage(bot.id)
      onClose()
    },
    onOpenBotSettings: (bot) => {
      openBotSettingsPage(bot.id)
      onClose()
    }
  }

  const select = (row: AgentHubListRow): void => {
    setSelectedKey(row.key)
    if (narrow) {
      setPaneOpen(true)
    }
  }
  const move = (delta: number): void => {
    const at = visibleRows.findIndex((row) => row.key === selectedKey)
    const next = at === -1 ? (delta > 0 ? 0 : visibleRows.length - 1) : at + delta
    const row = visibleRows[Math.min(Math.max(next, 0), visibleRows.length - 1)]
    if (row) {
      setSelectedKey(row.key)
    }
  }
  const reset = (): void => {
    setShow('all')
    hostFilter.onChange(null)
    setQuery('')
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.metaKey || event.ctrlKey || event.defaultPrevented) {
      return
    }
    const target = event.target instanceof Node ? event.target : null
    // Why: the detail pane owns its own keys, digits for the answer card included.
    if (target !== event.currentTarget && !listRef.current?.contains(target)) {
      return
    }
    const inSearch = target === searchRef.current
    if (isEditableTarget(event.target) && !inSearch) {
      return
    }
    const handled = ((): boolean => {
      switch (event.key) {
        case 'ArrowDown':
        case 'ArrowUp':
          move(event.key === 'ArrowDown' ? 1 : -1)
          return true
        case 'Enter':
          if (event.target instanceof HTMLButtonElement) {
            return false
          }
          if (selectedRow) {
            if (narrow && !event.altKey) {
              setPaneOpen(true)
            } else {
              openRequest(selectedRow, event.altKey)
            }
          }
          return true
        default:
          break
      }
      if (inSearch || event.altKey) {
        return false
      }
      if (/^[1-9]$/.test(event.key)) {
        return cardRef.current?.chooseOption(Number(event.key) - 1) ?? false
      }
      switch (event.key) {
        case 'c':
          if (selectedRow?.bot) {
            openRequest(selectedRow, false)
          }
          return true
        case 'g':
          if (selectedRow) {
            openRequest(selectedRow, false)
          }
          return true
        case 'm':
          if (selectedRow) {
            openRequest(selectedRow, true)
          }
          return true
        case '/':
          searchRef.current?.focus()
          return true
        case 'f':
          setViewOpen(true)
          return true
        default:
          return false
      }
    })()
    if (handled) {
      event.preventDefault()
    }
  }

  const showPane = !narrow || paneOpen
  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="flex h-[min(640px,70vh)] min-h-[320px] outline-none"
    >
      <div
        ref={listRef}
        className={cn(
          'flex min-h-0 min-w-0 flex-col',
          narrow ? 'flex-1' : 'w-[380px] shrink-0 border-r border-border',
          narrow && paneOpen && 'hidden'
        )}
      >
        <AgentHubListColumn
          sections={shown}
          query={query}
          onQueryChange={setQuery}
          searchRef={searchRef}
          searching={searching}
          show={show}
          onShow={setShow}
          host={hostFilter}
          hostLabelOf={(row) => {
            const id = agentHubListRowWorktreeKey(row)
            return hostFilter.options.length >= 2 && id ? (hostLabels?.get(id) ?? null) : null
          }}
          filtersOn={filtersOn}
          onReset={reset}
          viewOpen={viewOpen}
          onViewOpenChange={(open) => {
            setViewOpen(open)
            if (!open) {
              rootRef.current?.focus()
            }
          }}
          selectedKey={selectedKey}
          workerKeys={workerKeys}
          now={now}
          context={context}
          onToggleSection={(id) =>
            setFoldOverrides((current) => {
              const section = shown.find((entry) => entry.id === id)
              return new Map(current).set(id, !section?.folded)
            })
          }
          onShowMoreIdle={() => setIdleExpanded(true)}
          onSelect={select}
          onJump={(row) => openRequest(row, false)}
          onMirror={(row) => openRequest(row, true)}
          onClose={onClose}
        />
      </div>
      {showPane ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <AgentHubListPane
            row={selectedRow}
            calm={raw[0]?.rows.length === 0}
            now={now}
            location={
              selectedRow && (selectedRow.terminal ?? selectedRow.thread)
                ? locationOf((selectedRow.terminal ?? selectedRow.thread)!)
                : null
            }
            context={context}
            onJump={(row) => openRequest(row, false)}
            onMirror={(row) => openRequest(row, true)}
            onSelectKey={setSelectedKey}
            controlRef={cardRef}
            onBack={
              narrow
                ? () => {
                    setPaneOpen(false)
                    rootRef.current?.focus()
                  }
                : undefined
            }
          />
        </div>
      ) : null}
    </div>
  )
}
