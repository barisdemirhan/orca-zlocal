// `bots.chats.*` changes: archive, pin, tag, rename and snooze a chat, tidy old ones, set a bot's
// auto-archive rule, ask the owner to delete a chat, and hand a chat to another bot. Kept apart from
// the chat reads, so the whole feature lives in these files.
import { randomUUID } from 'node:crypto'
import type { Bot } from '../../../../shared/bot-types'
import { botChatDeleteOfferBody } from '../../../../shared/bots/chat-manage/bot-chat-delete-offer'
import {
  BotChatAutoArchive,
  BotChatDeleteConfirm,
  BotChatDeleteOffer,
  BotChatHandoff,
  BotChatManage,
  BotChatTidy
} from '../../../../shared/bots/chat-manage/bot-chat-manage-params'
import { runtimeBotChats } from '../../../bots/bot-chat-session'
import { refuseBotGroupRoomCard } from '../../../bots/bot-group-session-access'
import {
  botChatDeleteRefusal,
  botChatRowOf,
  deleteBotChat,
  manageBotChat,
  tidyBotChats
} from '../../../bots/chat-manage/bot-chat-manage-ops'
import { botChatMetaStore } from '../../../bots/chat-manage/bot-chat-meta-store'
import { getStructuredAgentSessionHost } from '../../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import { defineMethod, InvalidArgumentError, notShared, type RpcContext } from '../core'
import { isAgentRpcCaller } from '../callers/rpc-caller-identity'
import { namedOrCallerBot } from './bots-caller-bot'
import { ownerOnly } from './bots-caller-gates'

/** The bot being managed; an agent's CLI manages its own bot's chats only. */
function managedBot(
  params: { botId?: string; callerSessionId?: string },
  context: RpcContext
): { bot: Bot; caller: string | null } {
  const { bot, caller, callerBot } = namedOrCallerBot(params, context)
  if (isAgentRpcCaller(context.caller) && callerBot?.id !== bot.id) {
    throw new InvalidArgumentError(
      "An agent manages only its own chats; the owner manages another's."
    )
  }
  if (caller && context.runtime.lookAround?.botOfLook(caller)) {
    throw new InvalidArgumentError('A look-around run only reads.')
  }
  return { bot, caller: caller ?? null }
}

const MANAGE_METHOD = defineMethod({
  name: 'bots.chats.manage',
  ...notShared('workspace'),
  params: BotChatManage,
  handler: async (params, context) => {
    const { bot, caller } = managedBot(params, context)
    return {
      bot: bot.name,
      ...(await manageBotChat(context.runtime, bot, params, caller))
    }
  }
})

const TIDY_METHOD = defineMethod({
  name: 'bots.chats.tidy',
  ...notShared('workspace'),
  params: BotChatTidy,
  handler: async (params, context) => {
    const { bot, caller } = managedBot(params, context)
    return tidyBotChats(context.runtime, bot, params, caller)
  }
})

const AUTO_ARCHIVE_METHOD = defineMethod({
  name: 'bots.chats.autoArchive',
  ...notShared('workspace'),
  params: BotChatAutoArchive,
  handler: async (params, context) => {
    const { bot } = managedBot(params, context)
    if (params.days !== undefined) {
      await botChatMetaStore().setAutoArchiveDays(bot.id, params.days)
    }
    const { autoArchiveDays } = await botChatMetaStore().get(bot.id)
    return { bot: bot.name, days: autoArchiveDays ?? null }
  }
})

/** The bot asks to delete a chat: nothing happens until the owner accepts the card in Orca. */
const DELETE_OFFER_METHOD = defineMethod({
  name: 'bots.chats.deleteOffer',
  ...notShared('workspace'),
  params: BotChatDeleteOffer,
  handler: async (params, context) => {
    const { runtime } = context
    const { bot, caller } = managedBot(params, context)
    if (!caller) {
      throw new InvalidArgumentError("Run this from the bot's chat; the card goes there.")
    }
    refuseBotGroupRoomCard(caller)
    const row = await botChatRowOf(runtime, bot, params.chatId ?? caller, caller)
    const refusal = await botChatDeleteRefusal(runtime, bot, row, context.signal)
    if (refusal) {
      return { offered: false, message: `Not offered. ${refusal}` }
    }
    const host = getStructuredAgentSessionHost()
    const destination = await host?.captureAgentStartDestination(caller)
    if (!host || !destination) {
      throw new InvalidArgumentError('Run this from your chat in Orca.')
    }
    const offer = {
      botId: bot.id,
      offerId: randomUUID(),
      chatId: row.id,
      title: row.title ?? '',
      ...(params.reason ? { reason: params.reason } : {}),
      offeredAt: Date.now()
    }
    const shown = await host.appendAgentStart(
      destination,
      {
        body: botChatDeleteOfferBody(offer, bot.name),
        messageId: `chat-delete-offer:${offer.offerId}`
      },
      Date.now()
    )
    return {
      offered: shown,
      message: shown
        ? 'Asked your owner. Nothing is deleted until they accept the card; you hear back only if they decline.'
        : 'No card was shown: this chat changed while Orca was adding it. Run the same command again.'
    }
  }
})

/** The owner pressed Delete on the card; shaped like a card answer so the card reads it as sent. */
const DELETE_CONFIRM_METHOD = defineMethod({
  name: 'bots.chats.deleteConfirmed',
  ...notShared('workspace'),
  params: BotChatDeleteConfirm,
  handler: async (params, context) => {
    ownerOnly(context, 'Only your owner deletes chats, in Orca.')
    const { runtime } = context
    runtime.bots.assertEnabled()
    const bot = runtime.bots.list().find((entry) => entry.id === params.botId)
    if (!bot) {
      throw new InvalidArgumentError('bot_not_found')
    }
    await deleteBotChat(runtime, bot, params.chatId, context.signal)
    return { sent: true as const }
  }
})

/** The owner hands a chat to another bot: its Home Chat gets the note and where the chat stands. */
const HANDOFF_METHOD = defineMethod({
  name: 'bots.chats.handoff',
  ...notShared('workspace'),
  params: BotChatHandoff,
  handler: async (params, context) => {
    ownerOnly(context, 'Only your owner hands chats off, in Orca.')
    const { runtime } = context
    runtime.bots.assertEnabled()
    const find = (id: string) => runtime.bots.list().find((entry) => entry.id === id)
    const from = find(params.botId)
    const to = find(params.toBotId)
    if (!from || !to || from.id === to.id) {
      throw new InvalidArgumentError('Pick another bot to hand the chat to.')
    }
    const row = await botChatRowOf(runtime, from, params.chatId)
    const lines = [
      `${from.name}'s owner hands this chat to you: ${JSON.stringify(row.title ?? 'New chat')} (chat:${row.id} on ${from.name}).`,
      params.note ? `Note: ${params.note}` : null,
      row.lastAsked ? `Last asked: ${row.lastAsked}` : null,
      row.lastSaid ? `Last said: ${row.lastSaid}` : null
    ]
    const sent = await runtimeBotChats(runtime).sendToChat(
      to.id,
      'owner',
      lines.filter(Boolean).join('\n')
    )
    if (sent.outcome.kind === 'refused') {
      throw new InvalidArgumentError(`${to.name} could not take it right now.`)
    }
    return { sent: true as const, bot: to.name, sessionId: sent.sessionId }
  }
})

export const BOT_CHATS_MANAGE_METHODS = [
  MANAGE_METHOD,
  TIDY_METHOD,
  AUTO_ARCHIVE_METHOD,
  DELETE_OFFER_METHOD,
  DELETE_CONFIRM_METHOD,
  HANDOFF_METHOD
]
