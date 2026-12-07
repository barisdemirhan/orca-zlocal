import { toast } from 'sonner'
import { callBotRpc } from '@/lib/bot-hosts'
import type { Bot } from '../../../../shared/bot-types'
import { EVENT_ONLY_SCHEDULE } from '../../../../shared/automation-event-triggers'
import type { AutomationBotTarget } from '../../../../shared/automations/automation-definition'
import { botAutomationSetup } from '../../../../shared/bots/bot-agent-setup'
import type { BotChatTreeChat } from '../../../../shared/bots/bot-chat-tree'

type ManageChange = {
  action: 'archive' | 'unarchive' | 'pin' | 'unpin' | 'tag' | 'untag' | 'rename' | 'snooze' | 'wake'
  tags?: string[]
  title?: string
  until?: number
}

const SNOOZE_PROMPT =
  'This chat was snoozed and its time is up. Say where it stands and what is next, in a line or two.'

/** One change to a bot chat; a refusal shows as a toast and resolves false. */
export async function changeBotChat(
  bot: Bot,
  chat: Pick<BotChatTreeChat, 'chatId'>,
  change: ManageChange
): Promise<boolean> {
  try {
    await callBotRpc(bot, 'bots.chats.manage', { botId: bot.id, chatId: chat.chatId, ...change })
    return true
  } catch (error) {
    toast.error(error instanceof Error ? error.message : String(error))
    return false
  }
}

/** Snooze hides the chat until `until`, when an automation asks the bot to bring it back up. */
export async function snoozeBotChat(
  bot: Bot,
  chat: Pick<BotChatTreeChat, 'chatId' | 'title'>,
  until: number
): Promise<boolean> {
  if (!(await changeBotChat(bot, chat, { action: 'snooze', until }))) {
    return false
  }
  const target: AutomationBotTarget = {
    botId: bot.id,
    runsIn: 'chat',
    chat: { sessionId: chat.chatId },
    resultsTo: 'chat'
  }
  try {
    await callBotRpc(bot, 'automation.create', {
      name: `Snoozed: ${chat.title || 'chat'}`.slice(0, 80),
      prompt: SNOOZE_PROMPT,
      agentId: botAutomationSetup(target, bot).agent,
      bot: target,
      workspaceMode: 'existing',
      ...EVENT_ONLY_SCHEDULE,
      once: { by: until }
    })
    return true
  } catch (error) {
    await changeBotChat(bot, chat, { action: 'wake' })
    toast.error(error instanceof Error ? error.message : String(error))
    return false
  }
}

export async function handOffBotChat(
  bot: Bot,
  chat: Pick<BotChatTreeChat, 'chatId'>,
  toBotId: string,
  note: string
): Promise<boolean> {
  try {
    await callBotRpc(bot, 'bots.chats.handoff', {
      botId: bot.id,
      chatId: chat.chatId,
      toBotId,
      ...(note.trim() ? { note: note.trim() } : {})
    })
    return true
  } catch (error) {
    toast.error(error instanceof Error ? error.message : String(error))
    return false
  }
}
