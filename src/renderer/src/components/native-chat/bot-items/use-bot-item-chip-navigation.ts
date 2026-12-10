import { botErrorMessage } from '@/components/bots/bot-presentation'
import { openBotGroup } from '@/lib/bot-group-catalog'
import { toast } from 'sonner'
import { useAppStore } from '@/store'
import { openBotItem, openBotItemInHome } from '@/components/bots/items/bot-item-open'
import { findBotByWorkspace } from '@/components/bots/bot-workspace'
import { useAgentHubChatDestination } from '@/components/agent-hub/agent-hub-chat-destinations'
import { closeAgentHubCanvas } from '@/components/agent-hub/agent-hub-canvas-store'
import { openBotItemInMirror } from '@/components/agent-hub/agent-hub-mirror-bot-item-open'
import { readBots } from '@/lib/bot-catalog'
import type { Bot } from '../../../../../shared/bot-types'
import { readBotGroups } from '@/lib/bot-group-catalog-snapshot'
import { botOfHomeWorkspace } from '../../../../../shared/bots/bot-homes'
import { useNativeChatVisualOwner } from '../media/visuals/native-chat-visual-owner'

/** The workspace the chat belongs to: a mirror shows chats of workspaces other than the active one. */
export function useChatWorktreeId(): string | null {
  const ownerWorktreeId = useNativeChatVisualOwner()?.worktreeId
  const activeWorktreeId = useAppStore((state) => state.activeWorktreeId)
  return ownerWorktreeId ?? activeWorktreeId
}

/** The chat's bot is the one whose home its workspace is. Read when clicked. */
export function useChatBotResolver(): () => { bot: Bot; inActive: boolean } | null {
  const ownerWorktreeId = useNativeChatVisualOwner()?.worktreeId
  return () => {
    const { activeWorktreeId } = useAppStore.getState()
    const worktreeId = ownerWorktreeId ?? activeWorktreeId
    const bot = findBotByWorkspace(readBots(), worktreeId)
    return bot ? { bot, inActive: worktreeId === activeWorktreeId } : null
  }
}

/** The item opens in the mirror's Activity tab when a mirror shows the chat, else in its Items tab;
 *  from another workspace, the bot's Home opens first. */
export function useOpenChipItem(): (uid: string, ownerBotId?: string) => void {
  const resolve = useChatBotResolver()
  const worktreeId = useChatWorktreeId()
  const mirror = useAgentHubChatDestination(useNativeChatVisualOwner()?.tabId ?? '')
  return (uid, ownerBotId) => {
    const found = resolve()
    if (!found) {
      const group = botOfHomeWorkspace(readBotGroups(), worktreeId)
      if (group) {
        if (worktreeId === useAppStore.getState().activeWorktreeId) {
          closeAgentHubCanvas()
          openBotItem(group, uid, ownerBotId)
        } else {
          void openBotGroup(group)
            .then(() => openBotItem(group, uid, ownerBotId))
            .catch((error: unknown) => toast.error(botErrorMessage(error)))
        }
      }
      return
    }
    if (mirror) {
      openBotItemInMirror(mirror, found.bot, uid)
    } else if (found.inActive) {
      // An open canvas snaps the right sidebar back, so the panel would never show.
      closeAgentHubCanvas()
      openBotItem(found.bot, uid)
    } else {
      void openBotItemInHome(found.bot, uid)
    }
  }
}
