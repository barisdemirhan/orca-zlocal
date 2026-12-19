import type { Bot } from '../../../shared/bot-types'
import type { BotController } from '../../bots/bot-controller'
import type { RpcCallerIdentity } from '../../runtime/rpc/callers/rpc-caller-identity'
import { AgentHubError } from '../../runtime/agent-hub/agent-hub-error'

/** The owner's own Orca picks which of this computer's bots is the Orb; an agent or a bot never does. */
export async function chooseAgentHubOrbBot(
  bots: Pick<BotController, 'setOrb'>,
  caller: RpcCallerIdentity | undefined,
  botId: string
): Promise<Bot> {
  if (caller?.kind !== 'desktop') {
    throw new AgentHubError('invalid_argument', 'Only the owner can choose which bot is the Orb.')
  }
  return bots.setOrb(botId)
}
