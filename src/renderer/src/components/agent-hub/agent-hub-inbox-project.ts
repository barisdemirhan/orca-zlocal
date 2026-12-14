import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import type { AgentHubRequestBase } from '../../../../shared/agent-hub-requests'
import type { AgentHubInboxItem } from './agent-hub-inbox-model'
import type { AgentHubInboxProject } from './agent-hub-inbox-sender-cards'
import type { AgentHubLocation, AgentHubPaneTarget } from './agent-hub-pane-target'
import type { AgentHubRequestPresentation } from './agent-hub-request-presentation'

/** The project an agent's entry belongs to, named as the Running tab names it. */
export function agentHubInboxProject(
  { payload }: AgentHubInboxItem,
  locationOf: (target: Pick<AgentHubPaneTarget, 'worktree' | 'repo'>) => AgentHubLocation,
  presentationOf: (host: string, request: AgentHubRequestBase) => AgentHubRequestPresentation
): AgentHubInboxProject | null {
  const target =
    payload.type === 'thread' || payload.type === 'finished'
      ? payload.thread
      : payload.type === 'request'
        ? presentationOf(payload.item.host, payload.item.request).target
        : null
  if (!target?.worktree) {
    return null
  }
  const hostId = target.worktree.hostId ?? LOCAL_EXECUTION_HOST_ID
  const location = locationOf(target)
  return {
    key: `${hostId}:${target.worktree.repoId}`,
    label: location.project,
    hostId,
    hostChip: location.host ?? null
  }
}
