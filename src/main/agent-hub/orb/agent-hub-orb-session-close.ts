import type { AgentHubOrbSession } from '../../../shared/agent-hub-orb'
import { FLOATING_TERMINAL_WORKTREE_ID } from '../../../shared/workspace/identity/floating-workspace-id'
import { isStructuredAgentId } from '../../../shared/agent-session/lifecycle/provider-handles/agent-session-provider-handle-encoding'
import type { StructuredAgentSessionHost } from '../../native-chat/agent-session-wire/host/structured-agent-session-host'
import type { OrcaRuntimeService } from '../../runtime/orca-runtime'
import { AgentHubError } from '../../runtime/agent-hub/agent-hub-error'
import { structuredSessionCloseSettled } from '../../runtime/orchestration/terminal-authority/structured-sessions/structured-worker-authority'
import { readOrbOperations } from '../../runtime/agent-hub/agent-hub-orb-operations'
import { HOST_STATE_PERSON } from '../../bots/team-share/teammate-rules'

export async function closeAgentHubOrbSession(
  runtime: Pick<OrcaRuntimeService, 'closeMobileSessionTab' | 'publishStructuredAgentSessionTab'>,
  host: StructuredAgentSessionHost,
  current: AgentHubOrbSession
): Promise<void> {
  const tabId = host.getSessionTabId(current.sessionId)
  if (tabId) {
    try {
      // The runtime snapshot addresses the session; the durable tab id belongs to its window.
      const outcome = await runtime.closeMobileSessionTab(
        `id:${FLOATING_TERMINAL_WORKTREE_ID}`,
        `agent-session:${current.sessionId}`,
        { person: HOST_STATE_PERSON, reason: 'user' }
      )
      if (
        outcome.refused ||
        host.getSessionTabId(current.sessionId) ||
        !structuredSessionCloseSettled(current.sessionId)
      ) {
        throw new AgentHubError('invalid_argument', 'Orb conversation could not be closed')
      }
    } catch (error) {
      if (
        !host.getSessionTabId(current.sessionId) &&
        !structuredSessionCloseSettled(current.sessionId)
      ) {
        const agent = host.deps.store.getRecord(current.sessionId)?.provider
        if (isStructuredAgentId(agent)) {
          await host.setSessionTabVisibility(current.sessionId, true, tabId)
          await runtime.publishStructuredAgentSessionTab({
            person: HOST_STATE_PERSON,
            workspaceId: FLOATING_TERMINAL_WORKTREE_ID,
            sessionId: current.sessionId,
            agent,
            activate: false
          })
        }
      }
      throw error
    }
  }
  if (structuredSessionCloseSettled(current.sessionId)) {
    releaseAgentHubOrbOperations(runtime, current.sessionId)
  }
}

/** Frees the operations a closed Orb chat held, so the next chat can take them. */
export function releaseAgentHubOrbOperations(runtime: object, sessionId: string): void {
  const operations = readOrbOperations(runtime)
  for (const event of operations?.snapshot() ?? []) {
    if (event.orbOperation?.sessionId === sessionId) {
      operations?.release(event.orbOperation.id)
    }
  }
}
