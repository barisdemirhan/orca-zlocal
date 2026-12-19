import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import type { AgentHubRunningModel, AgentHubRunningNode } from './agent-hub-running-model'

export type AgentHubRunningFold = { key: string; open: boolean }

/** An arrow-key row of the Running tab: a card header (no thread) or an agent. */
export type AgentHubRunningNavRow = {
  key: string
  thread: AgentPaneThread | null
  fold: AgentHubRunningFold | null
}

export function agentHubRunningParentFoldKey(paneKey: string): string {
  return `running:parent:${paneKey}`
}

/** The rows on screen, in display order. */
export function agentHubRunningNavRows(
  model: AgentHubRunningModel,
  closed: ReadonlySet<string>
): AgentHubRunningNavRow[] {
  const nodeRows = (node: AgentHubRunningNode): AgentHubRunningNavRow[] => {
    const foldKey = agentHubRunningParentFoldKey(node.thread.paneKey)
    const fold =
      node.workers.length + node.subagents.length > 0
        ? { key: foldKey, open: !closed.has(foldKey) }
        : null
    return [
      { key: node.thread.paneKey, thread: node.thread, fold },
      ...(fold?.open ? node.workers.flatMap(nodeRows) : [])
    ]
  }
  return [...model.projects, ...model.bots].flatMap((card) => {
    const open = !closed.has(card.key)
    return [
      { key: card.key, thread: null, fold: { key: card.key, open } },
      ...(open ? card.nodes.flatMap(nodeRows) : [])
    ]
  })
}
