import { translate } from '@/i18n/i18n'
import { agentHubIndicatorKind } from './agent-hub-lists'
import { paneTargetFromTerminalRow, type AgentHubPaneTarget } from './agent-hub-pane-target'
import {
  countRows,
  type AgentHubGroupNode,
  type AgentHubTerminalRow,
  type AgentHubWorkspaceNode
} from './agent-hub-terminal-tree'

export const AGENT_HUB_SLEEPING_GROUP = 'agent-hub:sleeping'
export const AGENT_HUB_OLDER_GROUP = 'agent-hub:older'

/** Keep pane identities and workspace ownership while moving rows into a group at the end. */
function moveAgentHubRows(
  groups: readonly AgentHubGroupNode[],
  moves: (row: AgentHubTerminalRow, keptChildren: number) => boolean,
  tail: { key: string; label: string }
): AgentHubGroupNode[] {
  const movedWorkspaces: AgentHubWorkspaceNode[] = []
  const kept = groups.flatMap((group) => {
    // A group already set aside stays as it is.
    if (group.key === AGENT_HUB_SLEEPING_GROUP) {
      return [group]
    }
    const workspaces = group.workspaces.flatMap((workspace) => {
      const movedRows: AgentHubTerminalRow[] = []
      const partition = (rows: AgentHubTerminalRow[]): AgentHubTerminalRow[] =>
        rows.flatMap((row) => {
          const children = partition(row.children)
          if (!moves(row, children.length)) {
            return [{ ...row, children }]
          }
          movedRows.push({ ...row, children: [] })
          return children
        })
      const rows = partition(workspace.rows)
      if (movedRows.length) {
        movedWorkspaces.push({
          ...workspace,
          key: `${group.key}:${workspace.key}`,
          rows: movedRows
        })
      }
      return rows.length ? [{ ...workspace, rows }] : []
    })
    return workspaces.length ? [{ ...group, workspaces, ...countRows(workspaces) }] : []
  })
  if (movedWorkspaces.length) {
    kept.push({ ...tail, workspaces: movedWorkspaces, ...countRows(movedWorkspaces) })
  }
  return kept
}

export function groupAgentHubSleepingRows(
  groups: readonly AgentHubGroupNode[],
  isSleeping: (target: AgentHubPaneTarget) => boolean
): AgentHubGroupNode[] {
  return moveAgentHubRows(groups, (row) => isSleeping(paneTargetFromTerminalRow(row)), {
    key: AGENT_HUB_SLEEPING_GROUP,
    label: translate('agentHub.sleep.group', 'Sleeping')
  })
}

/** A finished agent whose result has been read. */
export function isAgentHubOlderRow(row: AgentHubTerminalRow): boolean {
  return row.thread !== null && agentHubIndicatorKind(row.thread) === 'read'
}

export function countAgentHubOlderRows(groups: readonly AgentHubGroupNode[]): number {
  const count = (rows: readonly AgentHubTerminalRow[]): number =>
    rows.reduce((sum, row) => sum + (isAgentHubOlderRow(row) ? 1 : 0) + count(row.children), 0)
  return groups.reduce(
    (sum, group) =>
      sum + group.workspaces.reduce((total, workspace) => total + count(workspace.rows), 0),
    0
  )
}

/** Moves read results out of the way; a dispatcher with workers still listed keeps its place. */
export function groupAgentHubOlderRows(groups: readonly AgentHubGroupNode[]): AgentHubGroupNode[] {
  return moveAgentHubRows(groups, (row, kept) => kept === 0 && isAgentHubOlderRow(row), {
    key: AGENT_HUB_OLDER_GROUP,
    label: translate('agentHub.older.group', 'Older')
  })
}
