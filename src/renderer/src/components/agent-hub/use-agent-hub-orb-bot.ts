import { useMemo } from 'react'
import { readBots } from '@/lib/bot-catalog'
import { useListedBots } from '@/lib/use-listed-bots'
import { withoutOtherComputersOrbs } from '@/lib/bot-hosts'
import type { Bot } from '../../../../shared/bot-types'

/** The Orb's own bot on this computer (or the server a paired window uses); null while it has none. */
export function useAgentHubOrbBot(): Bot | null {
  const bots = useListedBots()
  return useMemo(() => bots.find((bot) => bot.role === 'orb') ?? null, [bots])
}

/** The same bot for code outside React. */
export function readAgentHubOrbBot(): Bot | null {
  return withoutOtherComputersOrbs(readBots()).find((bot) => bot.role === 'orb') ?? null
}
