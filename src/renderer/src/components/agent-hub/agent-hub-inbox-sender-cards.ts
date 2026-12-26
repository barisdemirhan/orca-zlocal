import type { ExecutionHostId } from '../../../../shared/execution-host/execution-host'
import type { BotChatOrigin } from '../../../../shared/bots/bot-chat-tree'
import type { AgentHubInboxSide, AgentHubInboxSort } from './agent-hub-inbox-groups'
import type { AgentHubInboxItem, AgentHubInboxItemGroup } from './agent-hub-inbox-model'

export type AgentHubInboxCardMode = 'needs-you' | 'results' | 'suggestions'

export type AgentHubInboxProject = {
  key: string
  label: string
  hostId: ExecutionHostId
  hostChip: string | null
}

/** Where an entry sits inside a bot's card: under one chat, its worker named on the row. */
export type AgentHubInboxChatPlace = {
  key: string
  origin: BotChatOrigin | 'worker'
  /** Null for Home Chat and for a place known only by its origin. */
  title: string | null
  workerName: string | null
}

export type AgentHubInboxRow = {
  group: AgentHubInboxItemGroup
  entry: AgentHubInboxItem
  workerName: string | null
}

export type AgentHubInboxSection = {
  key: string
  /** Null for rows with no chat (a sign-in, an access request, an agent's row). */
  place: AgentHubInboxChatPlace | null
  rows: AgentHubInboxRow[]
}

export type AgentHubInboxSenderCard = {
  key: string
  side: AgentHubInboxSide
  project: AgentHubInboxProject | null
  groups: AgentHubInboxItemGroup[]
  sections: AgentHubInboxSection[]
  /** Every row in the order it is listed. */
  rows: AgentHubInboxRow[]
  failed: number
  oldest: AgentHubInboxRow
}

export type AgentHubInboxCardInputs = {
  mode: AgentHubInboxCardMode
  within: AgentHubInboxSort
  /** An agent entry's project; null keeps its sender's own card. */
  projectOf: (entry: AgentHubInboxItem) => AgentHubInboxProject | null
  /** A bot entry's chat; null when it has none. */
  placeOf: (entry: AgentHubInboxItem, senderKey: string) => AgentHubInboxChatPlace | null
}

function entriesOf(
  group: AgentHubInboxItemGroup,
  mode: AgentHubInboxCardMode
): AgentHubInboxItem[] {
  if (mode === 'suggestions') {
    return group.suggestions
  }
  return mode === 'needs-you' ? group.asks : [...group.fails, ...group.results]
}

/** Needs you: by wait, unknown times last. Results: failures first, then newest. Suggestions: newest, unknown last. */
function rowOrder(inputs: AgentHubInboxCardInputs) {
  return (a: AgentHubInboxRow, b: AgentHubInboxRow): number => {
    if (inputs.mode === 'results') {
      return (
        Number(a.entry.kind !== 'fail') - Number(b.entry.kind !== 'fail') ||
        (b.entry.since ?? 0) - (a.entry.since ?? 0)
      )
    }
    const [x, y] = [a.entry.since, b.entry.since]
    if (inputs.mode === 'suggestions') {
      return x === null || y === null ? Number(x === null) - Number(y === null) : y - x
    }
    if (x === null || y === null) {
      return Number(x === null) - Number(y === null)
    }
    return inputs.within === 'longest' ? x - y : y - x
  }
}

function sectionsOf(
  rows: readonly AgentHubInboxRow[],
  inputs: AgentHubInboxCardInputs
): AgentHubInboxSection[] {
  const sections = new Map<string, AgentHubInboxSection>()
  for (const row of rows) {
    const place =
      row.group.side === 'bots' && inputs.mode !== 'suggestions'
        ? inputs.placeOf(row.entry, row.group.key)
        : null
    const key = place?.key ?? ''
    let section = sections.get(key)
    if (!section) {
      section = { key, place, rows: [] }
      sections.set(key, section)
    }
    section.rows.push({ ...row, workerName: place?.workerName ?? null })
  }
  return [...sections.values()]
}

/**
 * One card per sender on the Bots side and per project on the Agents side, in the senders' order.
 * Why sections lead the flat rows: a bot's rows are listed by chat, so keys follow what is drawn.
 */
export function buildAgentHubInboxCards(
  groups: readonly AgentHubInboxItemGroup[],
  inputs: AgentHubInboxCardInputs
): AgentHubInboxSenderCard[] {
  const cards = new Map<
    string,
    { project: AgentHubInboxProject | null; groups: AgentHubInboxItemGroup[] }
  >()
  for (const group of groups) {
    const [first] = entriesOf(group, inputs.mode)
    if (!first) {
      continue
    }
    const project = group.side === 'agents' ? inputs.projectOf(first) : null
    const key = project ? `${group.side}:project:${project.key}` : group.key
    const card = cards.get(key)
    if (card) {
      card.groups.push(group)
    } else {
      cards.set(key, { project, groups: [group] })
    }
  }
  return [...cards].map(([key, card]) => {
    const sorted = card.groups
      .flatMap((group) =>
        entriesOf(group, inputs.mode).map((entry) => ({ group, entry, workerName: null }))
      )
      .sort(rowOrder(inputs))
    const sections = sectionsOf(sorted, inputs)
    const rows = sections.flatMap((section) => section.rows)
    const age = (row: AgentHubInboxRow): number => row.entry.since ?? Number.MAX_SAFE_INTEGER
    return {
      key,
      side: card.groups[0]!.side,
      project: card.project,
      groups: card.groups,
      sections,
      rows,
      failed: rows.filter((row) => row.entry.kind === 'fail').length,
      oldest: rows.reduce((oldest, row) => (age(row) < age(oldest) ? row : oldest))
    }
  })
}

export const agentHubInboxCardSelection = (cardKey: string): string => `card:${cardKey}`

/** Opened or closed by hand, else the first card and the one holding the selected row are open. */
export function openAgentHubInboxCards(
  cards: readonly AgentHubInboxSenderCard[],
  overrides: ReadonlyMap<string, boolean>,
  selectedId: string | null
): Set<string> {
  return new Set(
    cards
      .filter(
        (card, index) =>
          overrides.get(card.key) ??
          (index === 0 || card.rows.some((row) => row.entry.id === selectedId))
      )
      .map((card) => card.key)
  )
}

/** What ↑ and ↓ walk: every card header, and the rows of the open cards. */
export function visibleAgentHubInboxKeys(
  cards: readonly AgentHubInboxSenderCard[],
  open: ReadonlySet<string>
): string[] {
  return cards.flatMap((card) => [
    agentHubInboxCardSelection(card.key),
    ...(open.has(card.key) ? card.rows.map((row) => row.entry.id) : [])
  ])
}
