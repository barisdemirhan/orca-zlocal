import type { AgentHubListRow } from './agent-hub-list-model'
import type { AgentHubLocation, AgentHubPaneTarget } from './agent-hub-pane-target'
import type { AgentHubGroupNode, AgentHubTerminalRow } from './agent-hub-terminal-tree'
import { agentHubListRowHost } from './AgentHubListColumn'
import { agentHubListRowLabels } from './AgentHubListRowView'

export function childRowKeys(tree: readonly AgentHubGroupNode[]): Set<string> {
  const keys = new Set<string>()
  const visit = (row: AgentHubTerminalRow): void => {
    for (const child of row.children) {
      keys.add(child.key)
      visit(child)
    }
  }
  for (const group of tree) {
    for (const node of group.workspaces) {
      node.rows.forEach(visit)
    }
  }
  return keys
}

export function matchesPane(row: AgentHubListRow, paneKey: string): boolean {
  return (
    row.terminal?.paneKey === paneKey ||
    row.thread?.paneKey === paneKey ||
    row.entry?.id === paneKey ||
    row.entry?.id === `thread:${paneKey}`
  )
}

export function agentHubListRowPasses(
  row: AgentHubListRow,
  filter: {
    show: 'all' | 'bots' | 'agents'
    host: string | null
    trimmed: string
    locationOf: (target: Pick<AgentHubPaneTarget, 'worktree' | 'repo'>) => AgentHubLocation
  }
): boolean {
  const { show, host, trimmed, locationOf } = filter
  if ((show === 'bots' && row.bot === null) || (show === 'agents' && row.bot !== null)) {
    return false
  }
  if (host !== null && agentHubListRowHost(row) !== host) {
    return false
  }
  if (trimmed === '') {
    return true
  }
  const located = row.terminal ?? row.thread
  const pr = row.terminal?.worktree.linkedPR
  const labels = agentHubListRowLabels(row)
  return [
    labels.name,
    labels.title,
    row.project,
    row.workspace,
    row.bot?.name,
    located ? locationOf(located).host : null,
    pr ? `#${pr}` : null
  ].some((text) => text?.toLowerCase().includes(trimmed))
}
