import type { AgentHubInboxItem } from './agent-hub-inbox-model'
import {
  agentHubInboxCardSelection,
  type AgentHubInboxSenderCard
} from './agent-hub-inbox-sender-cards'
import type { AgentHubInboxSide } from './agent-hub-inbox-groups'

export type AgentHubInboxKeyState = {
  /** Card headers and visible rows, in the order drawn. */
  order: string[]
  selectedKey: string | null
  selectedEntry: AgentHubInboxItem | null
  /** The card of the selection: its header's, or the one holding the selected row. */
  card: AgentHubInboxSenderCard | null
  onHeader: boolean
  expandedKey: string | null
  botsActive: boolean
  side: AgentHubInboxSide
  select: (key: string) => void
  setExpanded: (key: string | null) => void
  setCardOpen: (cardKey: string, open: boolean) => void
  cardIsOpen: boolean
  toggle: (entryId: string) => void
  selectSide: (side: AgentHubInboxSide) => void
  onLater: (entry: AgentHubInboxItem) => void
  onMarkRead: (entries: AgentHubInboxItem[]) => void
  onOpenEntry: (entry: AgentHubInboxItem, popout: boolean) => void
  onSearch: () => void
}

function isResult(entry: AgentHubInboxItem | null): entry is AgentHubInboxItem {
  return entry?.kind === 'result' || entry?.kind === 'fail'
}

/** The Inbox's own keys; true when the key was used. */
export function handleAgentHubInboxKey(
  event: React.KeyboardEvent,
  state: AgentHubInboxKeyState
): boolean {
  const { selectedEntry: entry, card, onHeader } = state
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowUp': {
      const { order } = state
      if (order.length === 0) {
        return false
      }
      const at = order.indexOf(state.selectedKey ?? '')
      const delta = event.key === 'ArrowDown' ? 1 : -1
      const next = at === -1 ? (delta > 0 ? 0 : order.length - 1) : at + delta
      state.select(order[Math.min(Math.max(next, 0), order.length - 1)]!)
      return true
    }
    case 'ArrowRight':
      if (onHeader && card) {
        state.setCardOpen(card.key, true)
        return true
      }
      if (!entry) {
        return false
      }
      state.setExpanded(entry.id)
      return true
    case 'ArrowLeft':
      if (entry && state.expandedKey === entry.id) {
        state.setExpanded(null)
        return true
      }
      if (card) {
        state.setCardOpen(card.key, false)
        state.select(agentHubInboxCardSelection(card.key))
        return true
      }
      return entry !== null
    case 'b':
    case 'B':
      if (state.botsActive) {
        state.selectSide(state.side === 'bots' ? 'agents' : 'bots')
      }
      return state.botsActive
    case 'l':
    case 'L':
      if (entry && entry.kind !== 'suggestion') {
        state.onLater(entry)
        return true
      }
      return false
    case 'e':
    case 'E':
      if (isResult(entry)) {
        state.onMarkRead([entry])
        return true
      }
      return false
    case '/':
      state.onSearch()
      return true
    case 'Enter':
      if (onHeader && card) {
        state.setCardOpen(card.key, !state.cardIsOpen)
        return true
      }
      if (!entry) {
        return false
      }
      if (event.altKey) {
        state.onOpenEntry(entry, true)
      } else {
        state.toggle(entry.id)
      }
      return true
    default:
      return false
  }
}
