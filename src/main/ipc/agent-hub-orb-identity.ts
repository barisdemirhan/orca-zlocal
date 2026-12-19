import { ipcMain } from 'electron'
import type { AgentHubOrbIdentityFiles } from '../../shared/agent-hub-orb-identity'
import type { BotController } from '../bots/bot-controller'
import type { Store } from '../persistence/loading-store/store'
import {
  agentHubOrbIdentityOptions,
  ensureAgentHubOrbDirectory,
  getAgentHubOrbDirectory,
  refreshAgentHubOrbInstructions
} from '../agent-hub/orb/agent-hub-orb-directory'
import {
  agentHubOrbIdentityDirectory,
  findAgentHubOrbBot
} from '../agent-hub/orb/agent-hub-orb-bot'
import { forgetAgentHubOrbBotMemory } from '../agent-hub/orb/agent-hub-orb-bot-memory'
import {
  forgetAgentHubOrbMemory,
  readAgentHubOrbMemory,
  readAgentHubOrbSoul,
  readAgentHubOrbUser,
  writeAgentHubOrbSoul,
  writeAgentHubOrbUser
} from '../agent-hub/orb/agent-hub-orb-identity-files'

/** The Orb bot writes its own instructions from its home files; only the Orb folder needs this. */
async function refresh(store: Store): Promise<{ truncated: boolean }> {
  if (findAgentHubOrbBot(store.getBots())) {
    return { truncated: false }
  }
  return refreshAgentHubOrbInstructions(
    getAgentHubOrbDirectory(),
    agentHubOrbIdentityOptions(store.getSettings())
  )
}

async function readIdentity(store: Store): Promise<AgentHubOrbIdentityFiles> {
  const directory = agentHubOrbIdentityDirectory(store.getBots())
  const [soul, user, memory, { truncated }] = await Promise.all([
    readAgentHubOrbSoul(directory),
    readAgentHubOrbUser(directory),
    readAgentHubOrbMemory(directory),
    refresh(store)
  ])
  return { soul, user, memory, truncated }
}

export function registerAgentHubOrbIdentityHandlers(
  store: Store,
  bots: Pick<BotController, 'memory'>
): void {
  ipcMain.handle('app:getAgentHubOrbDirectory', () =>
    findAgentHubOrbBot(store.getBots())
      ? agentHubOrbIdentityDirectory(store.getBots())
      : ensureAgentHubOrbDirectory(undefined, agentHubOrbIdentityOptions(store.getSettings()))
  )
  ipcMain.handle('app:readAgentHubOrbIdentity', () => readIdentity(store))
  ipcMain.handle('app:writeAgentHubOrbSoul', async (_event, text: unknown) => {
    await writeAgentHubOrbSoul(
      typeof text === 'string' ? text : '',
      agentHubOrbIdentityDirectory(store.getBots())
    )
    return readIdentity(store)
  })
  ipcMain.handle('app:writeAgentHubOrbUser', async (_event, text: unknown) => {
    await writeAgentHubOrbUser(
      typeof text === 'string' ? text : '',
      agentHubOrbIdentityDirectory(store.getBots())
    )
    return readIdentity(store)
  })
  ipcMain.handle('app:forgetAgentHubOrbMemory', async (_event, line: unknown) => {
    const raw = typeof line === 'string' ? line : null
    const orbBot = findAgentHubOrbBot(store.getBots())
    await (orbBot
      ? forgetAgentHubOrbBotMemory(bots, orbBot, raw)
      : forgetAgentHubOrbMemory(raw, agentHubOrbIdentityDirectory(store.getBots())))
    return readIdentity(store)
  })
  ipcMain.handle('app:refreshAgentHubOrbInstructions', async () => refresh(store))
}
