import { useEffect, useMemo, useRef, useState } from 'react'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import type { AgentHubCardControl } from './AgentHubAttentionCard'
import type { AgentHubInboxItem, AgentHubInboxModel } from './agent-hub-inbox-model'
import type { AgentHubInboxSide } from './agent-hub-inbox-groups'
import type { AgentHubInboxBotTree } from './agent-hub-inbox-chat-place'
import { handleAgentHubInboxKey } from './agent-hub-inbox-keys'
import {
  agentHubInboxCardSelection,
  openAgentHubInboxCards,
  visibleAgentHubInboxKeys,
  type AgentHubInboxProject,
  type AgentHubInboxRow,
  type AgentHubInboxSenderCard
} from './agent-hub-inbox-sender-cards'
import {
  readAgentHubPanelListState,
  updateAgentHubPanelListState,
  useAgentHubPanelListState,
  type AgentHubInboxMode
} from './agent-hub-panel-list-state'
import { useAgentHubHeldInbox } from './use-agent-hub-held-inbox'
import { useAgentHubInboxCards } from './use-agent-hub-inbox-cards'
import { useAgentHubAnsweredGhosts, type AgentHubAnsweredGhost } from './use-agent-hub-inbox-ghosts'

export type { AgentHubAnsweredGhost, AgentHubInboxRow }

export type AgentHubInboxView = {
  side: AgentHubInboxSide
  mode: AgentHubInboxMode
  /** Every row of the mode, closed cards included. */
  rows: AgentHubInboxRow[]
  cards: AgentHubInboxSenderCard[]
  openCards: ReadonlySet<string>
  selectedKey: string | null
  /** The card whose header is selected. */
  selectedCardKey: string | null
  expandedKey: string | null
  replyingKey: string | null
  selectSide: (side: AgentHubInboxSide) => void
  selectMode: (mode: AgentHubInboxMode) => void
  toggle: (key: string) => void
  toggleCard: (cardKey: string) => void
  /** Opens a row's answer card, or its reply box for a result. */
  answer: (entryId: string) => void
  reply: (entryId: string) => void
  endReply: (fold: boolean) => void
  startQueue: () => void
  ghosts: AgentHubAnsweredGhost[]
  reportBotTree: (groupKey: string, tree: AgentHubInboxBotTree) => void
  onPanelKey: (event: React.KeyboardEvent) => boolean
  controlRef: React.RefObject<AgentHubCardControl | null>
  selectedThread: AgentPaneThread | null
}

function setCardOpen(cardKey: string, open: boolean): void {
  const inboxCardOpen = new Map(readAgentHubPanelListState().inboxCardOpen).set(cardKey, open)
  updateAgentHubPanelListState({ inboxCardOpen })
}

/** A row picked by the Inbox itself may sit in a closed card. */
function revealCardOf(
  cards: readonly AgentHubInboxSenderCard[],
  open: ReadonlySet<string>,
  entryId: string
): void {
  const holder = cards.find((card) => card.rows.some((row) => row.entry.id === entryId))
  if (holder && !open.has(holder.key)) {
    setCardOpen(holder.key, true)
  }
}

export function useAgentHubInboxView(
  model: AgentHubInboxModel,
  rootRef: React.RefObject<HTMLElement | null>,
  actions: {
    initialEntryId?: string | null
    projectOf?: (entry: AgentHubInboxItem) => AgentHubInboxProject | null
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
  const [replyingKey, setReplyingKey] = useState<string | null>(null)
  const [answering, setAnswering] = useState(false)
  const controlRef = useRef<AgentHubCardControl>(null)
  const ghosts = useAgentHubAnsweredGhosts(model)
  const { cards, rows, reportBotTree } = useAgentHubInboxCards(held, side, mode, actions.projectOf)
  const openCards = openAgentHubInboxCards(cards, listState.inboxCardOpen, selectedKey)
  const selected = rows.find(({ entry }) => entry.id === selectedKey)?.entry ?? null
  const headerCard = cards.find((card) => agentHubInboxCardSelection(card.key) === selectedKey)
  const card =
    headerCard ?? cards.find((entry) => entry.rows.some((row) => row.entry.id === selected?.id))
  const expanded = rows.some(({ entry }) => entry.id === expandedKey) ? expandedKey : null
  const order = useMemo(
    () =>
      mode === 'suggestions'
        ? rows.map(({ entry }) => entry.id)
        : visibleAgentHubInboxKeys(cards, openCards),
    [cards, mode, openCards, rows]
  )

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
      if (next) {
        revealCardOf(cards, openCards, next)
      } else {
        setAnswering(false)
      }
    }
  }, [answering, cards, expanded, openCards, rows])

  useEffect(() => {
    if (selectedKey) {
      rootRef.current
        ?.querySelector(
          ':is([data-agent-hub-inbox-row], [data-agent-hub-inbox-head])[data-selected="true"]'
        )
        ?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [rootRef, selectedKey])

  const setExpanded = (key: string | null): void => {
    setAnswering(false)
    setReplyingKey(null)
    setExpandedKey(key)
  }
  const select = (key: string): void => {
    setExpanded(null)
    setSelectedKey(key)
    rootRef.current?.focus()
  }
  const clearSelection = (): void => {
    setExpanded(null)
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
    setSelectedKey(key)
    setExpanded(expandedKey === key ? null : key)
  }
  const answer = (entryId: string): void => {
    setSelectedKey(entryId)
    setExpanded(entryId)
  }
  const startQueue = (): void => {
    const next = rows[0]?.entry.id
    if (mode === 'needs-you' && next) {
      revealCardOf(cards, openCards, next)
      setSelectedKey(next)
      setExpandedKey(next)
      setAnswering(true)
    }
  }

  return {
    side,
    mode,
    rows,
    cards,
    openCards,
    selectedKey: selected?.id ?? null,
    selectedCardKey: headerCard?.key ?? null,
    expandedKey: expanded,
    replyingKey,
    selectSide,
    selectMode,
    toggle,
    toggleCard: (cardKey) => setCardOpen(cardKey, !openCards.has(cardKey)),
    answer,
    reply: (entryId) => {
      answer(entryId)
      setReplyingKey(entryId)
    },
    endReply: (fold) => {
      setReplyingKey(null)
      if (fold) {
        setExpandedKey(null)
      }
    },
    startQueue,
    ghosts,
    reportBotTree,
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
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.defaultPrevented ||
        (event.key === 'Enter' && onButton && !event.altKey)
      ) {
        return false
      }
      const used = handleAgentHubInboxKey(event, {
        order,
        selectedKey: headerCard ? selectedKey : (selected?.id ?? null),
        selectedEntry: selected,
        card: card ?? null,
        onHeader: headerCard !== undefined,
        cardIsOpen: card ? openCards.has(card.key) : false,
        expandedKey: expanded,
        botsActive: model.botsActive,
        side,
        select,
        setExpanded,
        setCardOpen,
        toggle,
        selectSide,
        ...actions
      })
      if (used) {
        event.preventDefault()
      }
      return used
    },
    controlRef,
    selectedThread:
      selected?.payload.type === 'thread' || selected?.payload.type === 'finished'
        ? selected.payload.thread
        : null
  }
}
