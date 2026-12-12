import { agentHubIndicatorKind, agentHubThreadFailed } from './agent-hub-lists'
import { AGENT_HUB_SLEEPING_GROUP } from './agent-hub-sleeping-groups'
import type { AgentHubGroupNode, AgentHubTerminalRow } from './agent-hub-terminal-tree'
import { agentHubRowIsIdleAgent } from './agent-hub-tree-bot-groups'

export type AgentHubStateFilter = 'all' | 'ask' | 'work' | 'done' | 'failed' | 'idle' | 'sleep'
export const AGENT_HUB_STATE_FILTERS: readonly AgentHubStateFilter[] = [
  'all',
  'ask',
  'work',
  'done',
  'failed',
  'idle',
  'sleep'
]

export type AgentHubStateCounts = Record<Exclude<AgentHubStateFilter, 'all'>, number>

/** The chip a row answers to; shells and read results answer to none. */
function rowState(row: AgentHubTerminalRow): Exclude<AgentHubStateFilter, 'all' | 'sleep'> | null {
  if (agentHubRowIsIdleAgent(row)) {
    return 'idle'
  }
  const kind = row.thread ? agentHubIndicatorKind(row.thread) : null
  if (kind === 'ask' || kind === 'work') {
    return kind
  }
  // Only unread results count; an idle thread with nothing to read answers to no chip.
  if (kind !== 'done') {
    return null
  }
  return row.thread && agentHubThreadFailed(row.thread) ? 'failed' : 'done'
}

export function agentHubRowMatchesState(
  row: AgentHubTerminalRow,
  filter: AgentHubStateFilter
): boolean {
  return filter === 'all' || rowState(row) === filter
}

/** Sleeping shows only its own group; any other chip leaves that group out. */
export function applyAgentHubStateGroupFilter(
  groups: readonly AgentHubGroupNode[],
  filter: AgentHubStateFilter
): AgentHubGroupNode[] {
  if (filter === 'all') {
    return [...groups]
  }
  return groups.filter((group) => (group.key === AGENT_HUB_SLEEPING_GROUP) === (filter === 'sleep'))
}

function tally(
  rows: readonly AgentHubTerminalRow[],
  into: AgentHubStateCounts,
  sleeping: boolean,
  counts: (row: AgentHubTerminalRow) => boolean
) {
  for (const row of rows) {
    const state = counts(row) ? (sleeping ? 'sleep' : rowState(row)) : null
    if (state) {
      into[state]++
    }
    tally(row.children, into, sleeping, counts)
  }
}

/**
 * Chip counts over a tree already narrowed by the search and the other filters, so a chip's
 * count is what choosing it shows. `counts` leaves out rows kept only as a path.
 */
export function tallyAgentHubStates(
  groups: readonly AgentHubGroupNode[],
  counts: (row: AgentHubTerminalRow) => boolean = () => true
): AgentHubStateCounts {
  const into: AgentHubStateCounts = { ask: 0, work: 0, done: 0, failed: 0, idle: 0, sleep: 0 }
  for (const group of groups) {
    const sleeping = group.key === AGENT_HUB_SLEEPING_GROUP
    for (const workspace of group.workspaces) {
      tally(workspace.rows, into, sleeping, counts)
    }
  }
  return into
}
