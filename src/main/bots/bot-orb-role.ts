import type { Bot } from '../../shared/bot-types'
import { LOCAL_EXECUTION_HOST_ID } from '../../shared/execution-host/execution-host'

/** The records that change when `botId` becomes the Orb: it gains the role, every other local bot loses it.
 *  A bot that loses it is an ordinary bot again, left as it is. */
export function botsWithOrbRole(bots: readonly Bot[], botId: string, now: number): Bot[] {
  const target = bots.find((bot) => bot.id === botId)
  if (!target || target.hostId !== LOCAL_EXECUTION_HOST_ID) {
    throw new Error('bot_not_found')
  }
  const changed: Bot[] = []
  for (const bot of bots) {
    if (bot.hostId !== LOCAL_EXECUTION_HOST_ID || (bot.id === botId) === (bot.role === 'orb')) {
      continue
    }
    if (bot.id === botId) {
      changed.push({ ...bot, role: 'orb', updatedAt: now })
    } else {
      const { role: _lost, ...rest } = bot
      changed.push({ ...rest, updatedAt: now })
    }
  }
  return changed
}
