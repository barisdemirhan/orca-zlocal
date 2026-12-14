import { defineMethod, type RpcContext } from '../core'
import { AgentHubError } from '../../agent-hub/agent-hub-error'
import {
  AgentHubOrbOpenParamsSchema,
  AgentHubOrbListParamsSchema,
  AgentHubOrbReleaseOperationParamsSchema,
  AgentHubOrbSetBotParamsSchema
} from '../../../../shared/agent-hub-orb-params'
import { chooseAgentHubOrbBot } from '../../../agent-hub/orb/agent-hub-orb-bot-choice'
import { requireStructuredCapability } from './structured-sessions/creation/structured-agent-session-gate'

function orbFor(ctx: RpcContext, cleanup = false) {
  if (!cleanup) {
    ctx.runtime.agentHubOrb.requireEnabled()
  }
  if (ctx.caller?.kind === 'paired-device' || ctx.clientKind === 'mobile') {
    throw new AgentHubError('disabled', 'Agent Hub Orb is unavailable to paired clients')
  }
  requireStructuredCapability(ctx)
  return ctx.runtime.agentHubOrb
}

export const AGENT_HUB_ORB_METHODS = [
  defineMethod({
    name: 'agentHub.orb.close',
    permission: 'workspace',
    share: 'not-shared',
    params: null,
    handler: async (_params, ctx) => {
      await orbFor(ctx, true).close()
      return null
    }
  }),
  defineMethod({
    name: 'agentHub.orb.open',
    permission: 'workspace',
    share: 'not-shared',
    params: AgentHubOrbOpenParamsSchema,
    handler: (params, ctx) => orbFor(ctx).open(params)
  }),
  defineMethod({
    name: 'agentHub.orb.setBot',
    permission: 'workspace',
    share: 'not-shared',
    params: AgentHubOrbSetBotParamsSchema,
    handler: async (params, ctx) => {
      orbFor(ctx)
      return { bot: await chooseAgentHubOrbBot(ctx.runtime.bots, ctx.caller, params.botId) }
    }
  }),
  defineMethod({
    name: 'agentHub.orb.current',
    permission: 'workspace',
    share: 'not-shared',
    params: null,
    handler: async (_params, ctx) => {
      const orb = orbFor(ctx)
      await ctx.runtime.ensureStructuredAgentSessionHost()
      return orb.current()
    }
  }),
  defineMethod({
    name: 'agentHub.orb.list',
    permission: 'workspace',
    share: 'not-shared',
    params: AgentHubOrbListParamsSchema,
    handler: (params, ctx) => orbFor(ctx).list(params.limit)
  }),
  defineMethod({
    name: 'agentHub.orb.releaseOperation',
    permission: 'workspace',
    share: 'not-shared',
    params: AgentHubOrbReleaseOperationParamsSchema,
    handler: (params, ctx) => {
      if (ctx.caller?.kind !== 'desktop' && ctx.caller?.kind !== 'paired-device') {
        throw new AgentHubError('invalid_argument', 'Take control from the target pane.')
      }
      return { released: ctx.runtime.agentHub.orbOperations.release(params.operationId) }
    }
  })
] as const
