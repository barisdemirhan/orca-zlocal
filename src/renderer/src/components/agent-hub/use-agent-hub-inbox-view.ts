import { useEffect, useMemo, useRef, useState } from 'react'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import type { AgentHubCardControl } from './AgentHubAttentionCard'
import type {
  AgentHubInboxItem,
  AgentHubInboxItemGroup,
  AgentHubInboxModel
} from './agent-hub-inbox-model'
import { agentHubInboxSenderName } from './agent-hub-inbox-sender'
import type { AgentHubInboxSide } from './agent-hub-inbox-groups'
import {
  updateAgentHubPanelListState,
  useAgentHubPanelListState,
  type AgentHubInboxMode
} from './agent-hub-panel-list-state'
import { useAgentHubHeldInbox } from './use-agent-hub-held-inbox'

const ANSWERED_LINGER_MS = 1800

export type AgentHubAnsweredGhost = { id: string; side: 'bots' | 'agents'; name: string }

/** An ask that left the Inbox shows "Answered" for 1.8 s before its row goes. */
function useAnsweredGhosts(model: AgentHubInboxModel): AgentHubAnsweredGhost[] {
  const known = useRef(new Map<string, AgentHubAnsweredGhost>())
  const [ghosts, setGhosts] = useState<AgentHubAnsweredGhost[]>([])
  useEffect(() => {
    const now = new Map<string, AgentHubAnsweredGhost>()
    for (const box of model.boxes) {
      for (const group of box.groups) {
        for (const ask of group.asks) {
          now.set(ask.id, { id: ask.id, side: box.side, name: agentHubInboxSenderName(group) })
        }
      }
    }
    for (const entry of model.hiddenEntries) {
      now.set(entry.id, { id: entry.id, side: entry.side, name: '' })
    }
    const gone = [...known.current.values()].filter((ghost) => !now.has(ghost.id) && ghost.name)
    known.current = now
    if (gone.length === 0) {
      return
    }
    setGhosts((current) => [...current, ...gone])
    const timer = setTimeout(
      () => setGhosts((current) => current.filter((ghost) => !gone.includes(ghost))),
      ANSWERED_LINGER_MS
    )
    return () => clearTimeout(timer)
  }, [model])
  return ghosts
}

export type AgentHubInboxRow = { group: AgentHubInboxItemGroup; entry: AgentHubInboxItem }

function rowsFor(
  boxes: AgentHubInboxModel['boxes'],
  side: AgentHubInboxSide,
  mode: AgentHubInboxMode
): AgentHubInboxRow[] {
  return (boxes.find((box) => box.side === side)?.groups ?? []).flatMap((group) => {
    const entries =
      mode === 'needs-you'
        ? group.asks
        : mode === 'results'
          ? [...group.fails, ...group.results]
          : group.suggestions
    return entries.map((entry) => ({ group, entry }))
  })
}

export type AgentHubInboxView = {
  side: AgentHubInboxSide
  mode: AgentHubInboxMode
  rows: AgentHubInboxRow[]
  selectedKey: string | null
  expandedKey: string | null
  selectSide: (side: AgentHubInboxSide) => void
  selectMode: (mode: AgentHubInboxMode) => void
  toggle: (key: string) => void
  startQueue: () => void
  ghosts: AgentHubAnsweredGhost[]
  onPanelKey: (event: React.KeyboardEvent) => boolean
  controlRef: React.RefObject<AgentHubCardControl | null>
  selectedThread: AgentPaneThread | null
}

export function useAgentHubInboxView(
  model: AgentHubInboxModel,
  rootRef: React.RefObject<HTMLElement | null>,
  actions: {
    initialEntryId?: string | null
    onLater: (entry: AgentHubInboxItem) => void
    onMarkRead: (entries: AgentHubInboxItem[]) => void
    onOpenEntry: (entry: AgentHubInboxItem, popout: boolean) => void
    onSearch: () => void
  }
): AgentHubInboxView {
  const listState = useAgentHubPanelListState()
  const held = useAgentHubHeldInbox(model, rootRef)
  const initialEntryId = useRef(actions.initialEntryId ?? null)
  useEffect(() => {
    initialEntryId.current = actions.initialEntryId ?? null
  }, [actions.initialEntryId])
  const side = model.botsActive ? (listState.side ?? model.boxes[0]?.side ?? 'bots') : 'agents'
  const mode = listState.inboxModes[side]
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [answering, setAnswering] = useState(false)
  const controlRef = useRef<AgentHubCardControl>(null)
  const ghosts = useAnsweredGhosts(model)
  const rows = useMemo(() => rowsFor(held, side, mode), [held, mode, side])
  const selected = rows.find(({ entry }) => entry.id === selectedKey)?.entry ?? null
  const expanded = rows.some(({ entry }) => entry.id === expandedKey) ? expandedKey : null

  useEffect(() => {
    const wanted = initialEntryId.current
    if (!wanted) {
      return
    }
    for (const box of model.boxes) {
      for (const group of box.groups) {
        const entry = group.asks.find((ask) => ask.id === wanted || ask.id === `thread:${wanted}`)
        if (entry) {
          initialEntryId.current = null
          updateAgentHubPanelListState({
            side: box.side,
            inboxModes: { ...listState.inboxModes, [box.side]: 'needs-you' }
          })
          setSelectedKey(entry.id)
          setExpandedKey(entry.id)
          return
        }
      }
    }
  }, [listState.inboxModes, model.boxes])

  useEffect(() => {
    if (answering && expanded === null) {
      const next = rows[0]?.entry.id ?? null
      setSelectedKey(next)
      setExpandedKey(next)
      if (!next) {
        setAnswering(false)
      }
    }
  }, [answering, expanded, rows])

  useEffect(() => {
    if (selected) {
      rootRef.current
        ?.querySelector('[data-agent-hub-inbox-row][data-selected="true"]')
        ?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [rootRef, selected])

  const clearSelection = (): void => {
    setAnswering(false)
    setExpandedKey(null)
    setSelectedKey(null)
  }
  const selectSide = (next: AgentHubInboxSide): void => {
    if (side !== next) {
      updateAgentHubPanelListState({ side: next })
      clearSelection()
    }
  }
  const selectMode = (next: AgentHubInboxMode): void => {
    if (mode !== next) {
      updateAgentHubPanelListState({ inboxModes: { ...listState.inboxModes, [side]: next } })
      clearSelection()
    }
  }
  const toggle = (key: string): void => {
    setAnswering(false)
    setSelectedKey(key)
    setExpandedKey((open) => (open === key ? null : key))
  }
  const startQueue = (): void => {
    const next = rows[0]?.entry.id
    if (mode === 'needs-you' && next) {
      setSelectedKey(next)
      setExpandedKey(next)
      setAnswering(true)
    }
  }
  const onKey = (event: React.KeyboardEvent): boolean => {
    if (event.metaKey || event.ctrlKey || event.defaultPrevented) {
      return false
    }
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        if (rows.length === 0) {
          return false
        }
        const at = rows.findIndex(({ entry }) => entry.id === selectedKey)
        const delta = event.key === 'ArrowDown' ? 1 : -1
        const next = at === -1 ? (delta > 0 ? 0 : rows.length - 1) : at + delta
        const key = rows[Math.min(Math.max(next, 0), rows.length - 1)].entry.id
        setAnswering(false)
        setExpandedKey(null)
        setSelectedKey(key)
        rootRef.current?.focus()
        return true
      }
      case 'ArrowRight':
      case 'ArrowLeft':
        if (!selected) {
          return false
        }
        setAnswering(false)
        setExpandedKey(event.key === 'ArrowRight' ? selected.id : null)
        return true
      case 'b':
      case 'B':
        if (model.botsActive) {
          selectSide(side === 'bots' ? 'agents' : 'bots')
        }
        return model.botsActive
      case 'l':
      case 'L':
        if (selected?.kind === 'ask') {
          actions.onLater(selected)
          return true
        }
        return false
      case 'e':
      case 'E':
        if (selected?.kind === 'result' || selected?.kind === 'fail') {
          actions.onMarkRead([selected])
          return true
        }
        return false
      case '/':
        actions.onSearch()
        return true
      case 'Enter':
        if (!selected) {
          return false
        }
        if (event.altKey) {
          actions.onOpenEntry(selected, true)
        } else {
          toggle(selected.id)
        }
        return true
      default:
        return false
    }
  }

  return {
    side,
    mode,
    rows,
    selectedKey: selected?.id ?? null,
    expandedKey: expanded,
    selectSide,
    selectMode,
    toggle,
    startQueue,
    ghosts,
    onPanelKey: (event) => {
      const target = event.target instanceof HTMLElement ? event.target : null
      const onButton =
        target !== null && target !== event.currentTarget && target.closest('button') !== null
      if (
        expanded &&
        /^[1-9]$/.test(event.key) &&
        !event.altKey &&
        !event.metaKey &&
        !event.ctrlKey
      ) {
        if (controlRef.current?.chooseOption(Number(event.key) - 1)) {
          event.preventDefault()
          return true
        }
      }
      if (!(event.key === 'Enter' && onButton && !event.altKey) && onKey(event)) {
        event.preventDefault()
        return true
      }
      return false
    },
    controlRef,
    selectedThread:
      selected?.payload.type === 'thread' || selected?.payload.type === 'finished'
        ? selected.payload.thread
        : null
  }
}
