import { PluginUiActionParams } from '../../../../../../shared/rpc-contract/structured-agent-session/plugin-ui-action-params'
import { defineMethod } from '../../../core'
import { requireInstalledStructuredHost } from '../creation/structured-agent-session-gate'
import { STRUCTURED_AGENT_SESSION_PLUGIN_UI_CLIENT_METHODS } from './structured-agent-session-plugin-ui-client'

/** Both plugin UI calls: the action and the client round trip. */
export const STRUCTURED_AGENT_SESSION_PLUGIN_UI_ACTION_METHODS = [
  defineMethod({
    name: 'agentSession.pluginUiAction',
    permission: 'workspace',
    share: 'not-shared',
    params: PluginUiActionParams,
    handler: async (params, ctx) => {
      const host = await requireInstalledStructuredHost(ctx, params.sessionId)
      await host.reads.actOnPluginUi(params.sessionId, params.action)
      return { ok: true as const }
    }
  }),
  ...STRUCTURED_AGENT_SESSION_PLUGIN_UI_CLIENT_METHODS
]
