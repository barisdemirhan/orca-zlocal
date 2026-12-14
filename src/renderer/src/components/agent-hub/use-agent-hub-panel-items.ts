import { useEffect, useMemo } from 'react'
import { activityThreadRowCopy } from '../activity/threads/activity-thread-presentation'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import type { AgentHubOpenRequest } from './AgentHubPanel'
import type { AgentHubLists } from './agent-hub-lists'
import type { AgentHubLineage } from './agent-hub-lineage'
import { paneTargetFromTerminalRow, paneTargetFromThread } from './agent-hub-pane-target'
import type { AgentHubGroupNode, AgentHubTerminalRow } from './agent-hub-terminal-tree'
import { visibleAgentHubTreeRows } from './agent-hub-terminal-tree-view'
import { useAgentHubPanelListState } from './agent-hub-panel-list-state'
import { agentHubRunningNavRows, type AgentHubRunningFold } from './agent-hub-running-nav'
import { useAgentHubRunningModel } from './use-agent-hub-running-model'
import type { AgentHubTab } from './agent-hub-keys'

export type HubItem = AgentHubOpenRequest & { key: string }

export function threadItem(thread: AgentPaneThread): HubItem {
  return {
    key: thread.paneKey,
    thread,
    target: paneTargetFromThread(thread, activityThreadRowCopy(thread).taskTitle)
  }
}

export function threadTarget(thread: AgentPaneThread | null): HubItem['target'] | null {
  return thread ? threadItem(thread).target : null
}

export function rowItem(row: AgentHubTerminalRow): HubItem {
  return { key: row.key, thread: row.thread, target: paneTargetFromTerminalRow(row) }
}

export type AgentHubPanelItems = {
  /** The rows that open an agent. */
  items: HubItem[]
  /** Every arrow-key stop, the Running tab's card headers included. */
  keys: string[]
  /** The Running tab's foldable rows, by key. */
  folds: ReadonlyMap<string, AgentHubRunningFold>
}

const NO_FOLDS: ReadonlyMap<string, AgentHubRunningFold> = new Map()

/** The keyboard-navigable rows of the Running, Agents and All tabs. */
export function useAgentHubPanelItems({
  tab,
  lists,
  lineage,
  expandedKeys,
  filteredTree,
  collapseOverrides,
  narrowed,
  foldAgentsList
}: {
  tab: AgentHubTab
  lists: AgentHubLists
  lineage: AgentHubLineage
  expandedKeys: ReadonlySet<string>
  filteredTree: readonly AgentHubGroupNode[]
  collapseOverrides: ReadonlyMap<string, boolean>
  narrowed: boolean
  foldAgentsList: boolean
}): AgentHubPanelItems {
  const running = useAgentHubRunningModel(lists.working, lineage)
  const { runningClosed } = useAgentHubPanelListState()
  return useMemo<AgentHubPanelItems>(() => {
    if (tab === 'running') {
      const rows = agentHubRunningNavRows(running, runningClosed)
      return {
        items: rows.flatMap((row) => (row.thread ? [threadItem(row.thread)] : [])),
        keys: rows.map((row) => row.key),
        folds: new Map(rows.flatMap((row) => (row.fold ? [[row.key, row.fold]] : [])))
      }
    }
    const items =
      tab === 'bots' || tab === 'inbox'
        ? []
        : visibleAgentHubTreeRows(
            filteredTree,
            collapseOverrides,
            narrowed,
            expandedKeys,
            foldAgentsList
          ).map(rowItem)
    return { items, keys: items.map((item) => item.key), folds: NO_FOLDS }
  }, [
    tab,
    running,
    runningClosed,
    expandedKeys,
    filteredTree,
    collapseOverrides,
    narrowed,
    foldAgentsList
  ])
}

export function useScrollSelectedAgentHubRow(
  rootRef: React.RefObject<HTMLElement | null>,
  selectedKey: string | null
): void {
  useEffect(() => {
    rootRef.current
      ?.querySelector(
        '[data-agent-hub-sender][data-selected="true"], [data-agent-hub-row][data-selected="true"]'
      )
      ?.scrollIntoView({ block: 'nearest' })
  }, [selectedKey, rootRef])
}
