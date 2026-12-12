import { openBotHomeTab } from '@/lib/bot-home-open'
import { callBotRpc } from '@/lib/bot-hosts'
import type { Bot } from '../../../../shared/bot-types'
import type { BotChatTreeRead } from '../../../../shared/bots/bot-chat-tree'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import { openBotSession, openWorkspaceChatRow } from '../bots/bot-session-open'
import { findAgentHubBotWorkerChat } from './agent-hub-bot-chat-claims'

/** Opens the bot chat a thread belongs to: its own chat, or the one that started a worker. */
export async function openAgentHubBotThreadChat(
  bot: Bot,
  thread: AgentPaneThread,
  from: { origin: 'home' | 'side' | 'worker'; session: string | null }
): Promise<void> {
  if (from.origin !== 'worker' && from.session) {
    openBotSession(bot, from.session)
    return
  }
  const tree = await callBotRpc<BotChatTreeRead>({ hostId: bot.hostId }, 'bots.chatTree', {
    botId: bot.id
  }).catch(() => null)
  const chat = tree
    ? (findAgentHubBotWorkerChat(
        tree.chats,
        {
          paneKey: thread.paneKey,
          worktreeId: thread.worktree.id,
          hostId: thread.worktree.hostId ?? LOCAL_EXECUTION_HOST_ID
        },
        bot.hostId
      ) ?? tree.chats.find((entry) => entry.chatId === tree.workspaceChats[thread.worktree.id]))
    : undefined
  if (!chat) {
    await openBotHomeTab(bot)
  } else if (!chat.closed && chat.liveSessionId) {
    openBotSession(bot, chat.liveSessionId)
  } else {
    openWorkspaceChatRow(bot, chat)
  }
}
