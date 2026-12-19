import {
  AGENT_HUB_GATES_CAPABILITY,
  AGENT_HUB_REQUESTS_CAPABILITY
} from '../../../../shared/agent-hub-capabilities'
import type { DeviceScope } from '../../../../shared/remote-runtime/session-graph/runtime-session-contracts'
import type { RpcContext } from '../core'
import type { AuthenticatedMobileSocket } from '../mobile/mobile-socket-wiring'
import { effectiveStagedReplyCapabilities } from './runtime-rpc-staged-replies'

function isAgentHubConsumerCapability(capability: string): boolean {
  return capability === AGENT_HUB_GATES_CAPABILITY || capability === AGENT_HUB_REQUESTS_CAPABILITY
}

export function socketClientCapabilityUpdate(
  socket: AuthenticatedMobileSocket | undefined,
  scope: DeviceScope,
  relayed: boolean
): RpcContext['updateClientCapabilities'] {
  if (!socket) {
    return undefined
  }
  return (next) => {
    socket.clientCapabilities =
      scope === 'mobile'
        ? (effectiveStagedReplyCapabilities(next, relayed) ?? next)
        : [
            ...(socket.clientCapabilities ?? []).filter(
              (capability) => !isAgentHubConsumerCapability(capability)
            ),
            ...next.filter(isAgentHubConsumerCapability)
          ]
  }
}
