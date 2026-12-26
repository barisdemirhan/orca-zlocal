import { useMemo } from 'react'
import { useAgentHubSleepingTargetTest } from './agent-hub-pane-sleep'
import { groupAgentHubOlderRows, groupAgentHubSleepingRows } from './agent-hub-sleeping-groups'
import type { AgentHubGroupNode, AgentHubTerminalRow } from './agent-hub-terminal-tree'
import { sortAgentHubTerminalTree, type AgentHubTreeOrder } from './agent-hub-terminal-tree-sort'
import {
  filterAgentHubTerminalTree,
  filterAgentHubTerminalTreeRows
} from './agent-hub-terminal-tree-view'
import {
  agentHubRowMatchesState,
  applyAgentHubStateGroupFilter,
  tallyAgentHubStates,
  type AgentHubStateCounts,
  type AgentHubStateFilter
} from './agent-hub-state-filter'
import { sortAgentHubWorkspacesByHost } from './agent-hub-tree-host-sort'
import { agentHubRowIsIdleAgent, foldAgentHubIdleRows } from './agent-hub-tree-bot-groups'
import {
  useAgentHubWindowFilterRowTest,
  type AgentHubWindowFilter
} from './agent-hub-window-filter'

export type AgentHubTreeExtras = {
  unreadOnly?: boolean
  botStartedOnly?: boolean
  stateFilter?: AgentHubStateFilter
  /** Orders each group's workspaces by host (local first), keeping the sort within a host. */
  sortByHost?: boolean
  /** Folds idle agents behind a count, except the workspaces named here. */
  foldIdle?: { openKeys: ReadonlySet<string> } | null
  /** Puts read results in their own group at the end. */
  groupOlder?: boolean
}

type RowTest = (row: AgentHubTerminalRow) => boolean

function allOf(tests: readonly (RowTest | undefined)[]): RowTest | undefined {
  const kept = tests.filter((test) => test !== undefined)
  return kept.length === 0 ? undefined : (row) => kept.every((test) => test(row))
}

export function useAgentHubSortedTree(
  tree: readonly AgentHubGroupNode[],
  query: string,
  order: AgentHubTreeOrder,
  filter: AgentHubWindowFilter,
  hostTest?: RowTest,
  extras: AgentHubTreeExtras = {}
): { tree: AgentHubGroupNode[]; stateCounts: AgentHubStateCounts } {
  const isSleeping = useAgentHubSleepingTargetTest()
  const windowTest = useAgentHubWindowFilterRowTest(filter)
  const {
    unreadOnly = false,
    botStartedOnly = false,
    stateFilter = 'all',
    sortByHost = false,
    foldIdle = null,
    groupOlder = false
  } = extras
  // Everything but the state chip; the chips are counted after it.
  const baseTest = useMemo(
    () =>
      allOf([
        windowTest,
        hostTest,
        unreadOnly ? (row) => row.thread?.unread === true : undefined,
        botStartedOnly ? (row) => row.bot !== undefined : undefined
      ]),
    [windowTest, hostTest, unreadOnly, botStartedOnly]
  )
  const rowTest = useMemo(
    () =>
      allOf([
        baseTest,
        stateFilter !== 'all' && stateFilter !== 'sleep'
          ? (row) => agentHubRowMatchesState(row, stateFilter)
          : undefined
      ]),
    [baseTest, stateFilter]
  )
  // A search or filter shows every match, so nothing folds then.
  const narrowed = query.trim() !== '' || rowTest !== undefined || stateFilter !== 'all'
  const openKeys = foldIdle?.openKeys
  const matched = useMemo(() => {
    const slept = groupAgentHubSleepingRows(tree, isSleeping)
    return filterAgentHubTerminalTree(groupOlder ? groupAgentHubOlderRows(slept) : slept, query)
  }, [tree, isSleeping, groupOlder, query])
  const stateCounts = useMemo(
    () =>
      baseTest
        ? tallyAgentHubStates(filterAgentHubTerminalTreeRows(matched, baseTest), baseTest)
        : tallyAgentHubStates(matched),
    [matched, baseTest]
  )
  const sortedTree = useMemo(() => {
    const stated = applyAgentHubStateGroupFilter(matched, stateFilter)
    const ordered = sortAgentHubTerminalTree(
      rowTest ? filterAgentHubTerminalTreeRows(stated, rowTest) : stated,
      order
    )
    const sorted = sortByHost ? sortAgentHubWorkspacesByHost(ordered) : ordered
    return openKeys && !narrowed
      ? foldAgentHubIdleRows(sorted, openKeys, agentHubRowIsIdleAgent)
      : sorted
  }, [matched, stateFilter, rowTest, order, sortByHost, openKeys, narrowed])
  return { tree: sortedTree, stateCounts }
}
