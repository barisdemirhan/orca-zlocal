import type { Bot } from '../../shared/bot-types'
import { readBotHomePicture } from './avatars/bot-avatar-revision'
import type { BotControllerDependencies } from './bot-controller-dependencies'
import { requireBotStore, requireStoredBot } from './bot-controller-store'
import { botHomeFolder, writeBotHome } from './bot-home'
import { botsWithOrbRole } from './bot-orb-role'

/** Makes this local bot the Orb and every other local bot an ordinary one; run inside the controller's queue. */
export async function saveOrbRole(deps: BotControllerDependencies, botId: string): Promise<Bot> {
  const store = requireBotStore(deps.getStore())
  const changed = botsWithOrbRole(store.getBots(), botId, Date.now())
  for (const bot of changed) {
    const home = await readBotHomePicture(deps, bot)
    if (home.known) {
      await writeBotHome(deps.filesystem, botHomeFolder(bot, deps.botsRoot()), bot)
    }
  }
  for (const bot of changed) {
    store.saveBot(bot)
  }
  deps.notifyBotsWritten(false)
  return requireStoredBot(store, botId)
}
