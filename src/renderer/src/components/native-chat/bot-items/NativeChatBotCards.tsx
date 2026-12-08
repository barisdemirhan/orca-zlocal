import { useBotForWorkspace } from '@/components/bots/bot-workspace'
import type { NativeChatHostOutage } from '@/components/native-chat/host-access/use-native-chat-host-outage'

/** A bot's page whose server is down (not stopped on purpose): its recovery card stands in for the
 *  composer. */
export function useNativeChatBotOutage(
  ownerWorktreeId: string | null | undefined,
  hostOutage: NativeChatHostOutage | null
): NativeChatHostOutage | null {
  const pageBot = useBotForWorkspace(ownerWorktreeId ?? null)
  return pageBot !== null && hostOutage?.kind !== 'stopped' ? hostOutage : null
}
