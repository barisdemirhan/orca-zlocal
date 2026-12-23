import type { OrcaRuntimeService } from '../../runtime/orca-runtime'

/** The runtime surface the Orb session manager and its helpers use. */
export type OrbRuntime = Pick<
  OrcaRuntimeService,
  | 'isAgentHubEnabled'
  | 'ensureStructuredAgentSessionHost'
  | 'resolveStructuredAgentSessionCreateIntent'
  | 'getAgentProviderSessionRows'
  | 'resolveStructuredAgentSessionLocalWorkspacePath'
  | 'getStructuredAgentCliSourceRoute'
  | 'publishStructuredAgentSessionTab'
  | 'closeMobileSessionTab'
  | 'teammateChatList'
  | 'bots'
  | 'getOrchestrationDb'
  | 'getRuntimeId'
> & { agentHub: Pick<OrcaRuntimeService['agentHub'], 'snapshot'> }
