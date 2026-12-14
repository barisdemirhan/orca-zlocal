import type { OrcaRuntimeService } from '../../runtime/orca-runtime'
import {
  AGENT_HUB_REQUESTS_CAPABILITY,
  AGENT_HUB_GATES_CAPABILITY
} from '../../../shared/agent-hub-capabilities'
import { DESKTOP_RENDERER_RUNTIME_CLIENT_CAPABILITIES } from './desktop-renderer-runtime-capabilities'
import { isFullTrustUIRenderer } from '../ui'

export function rendererCapabilities(
  runtime: OrcaRuntimeService,
  sender: Electron.WebContents,
  args: { method: string; params?: unknown }
): readonly string[] {
  const consumingHub =
    args.method === 'agentHub.respond' ||
    args.method === 'orchestration.gateResolveByUser' ||
    (args.method === 'runtime.clientEvents.subscribe' &&
      typeof args.params === 'object' &&
      args.params !== null &&
      'agentHub' in args.params &&
      args.params.agentHub === true)
  return consumingHub && isFullTrustUIRenderer(sender) && runtime.isAgentHubEnabled()
    ? [
        ...DESKTOP_RENDERER_RUNTIME_CLIENT_CAPABILITIES,
        AGENT_HUB_REQUESTS_CAPABILITY,
        AGENT_HUB_GATES_CAPABILITY
      ]
    : DESKTOP_RENDERER_RUNTIME_CLIENT_CAPABILITIES
}
