import type { StructuredAgentRegistry } from './structured-agent-registry'
import type { AgentSessionPluginClientCaller } from '../../../../shared/agent-session/plugin-surfaces/agent-session-plugin-client-wire'
import type { AgentSessionPluginUiAction } from '../../../../shared/agent-session/plugin-surfaces/agent-session-plugin-surface-wire'

/** A provider mod's surfaces: a press, layout change or pane close (redraws arrive as plugin surface
 *  updates), and a surface runtime's request for a mod's `Client` regions. */
export type StructuredAgentSessionPluginUiAdapter = {
  act(sessionId: string, action: AgentSessionPluginUiAction): Promise<void>
  callClient: AgentSessionPluginClientCaller
}

/** A session's mod surfaces belong to its provider's adapter, which acts only while it holds the session. */
export function structuredAgentSessionPluginUi(
  agents: Pick<StructuredAgentRegistry, 'registration'>,
  provider: string | null | undefined
): StructuredAgentSessionPluginUiAdapter | undefined {
  return provider ? agents.registration(provider)?.adapter.pluginUi : undefined
}
