// `orca bot chats archive|pin|rename|tag|search|tidy|auto-archive|snooze|handoff|delete`: a bot's and its
// owner's chat management. The host does the work; snooze and handoff reuse automations and mail.
import { BOT_CHAT_ID_PREFIX } from '../../shared/bots/bot-chat-row'
import type { BotRosterEntry } from '../../shared/bot-roster'
import { parseBotChatAge } from '../../shared/bots/chat-manage/bot-chat-meta'
import type { CommandHandler, HandlerContext } from '../dispatch/dispatch'
import {
  getOptionalNumberFlag,
  getOptionalStringFlag,
  getRepeatedStringFlag,
  getRequiredStringFlag
} from '../arguments/flags'
import { printResult } from '../output/command-result-output'
import { RuntimeClientError } from '../runtime/connection/types'
import { callerChat } from '../automations/automation-caller-chat'
import { ORCHESTRATION_SEND_HANDLER } from '../orchestration/messages/message-send-handler'
import { ago, oneLine } from '../workspaces/worktree-ps-format'
import type { BotChatsResult } from './bot-chats-format'
import { callBots, findBot } from './bot'

type Managed = {
  bot: string
  chatId: string
  title: string | null
  archived: boolean
  pinned: boolean
  tags: string[]
  snoozeUntil?: number
}

const chatFlag = (ctx: HandlerContext): string => getRequiredStringFlag(ctx.flags, 'chat')

async function botParams(ctx: HandlerContext): Promise<{ botId?: string }> {
  const selector = getOptionalStringFlag(ctx.flags, 'bot')
  return selector ? { botId: (await findBot(ctx.client, selector)).id } : {}
}

/** The bot to act for: the one named, else the one whose chat runs this. */
async function botIdOf(ctx: HandlerContext): Promise<string> {
  const named = (await botParams(ctx)).botId
  if (named) {
    return named
  }
  const roster = await ctx.client.call<{ bots: BotRosterEntry[] }>('bots.roster', {
    ...callerChat(),
    withoutChats: true
  })
  const self = roster.result.bots.find((bot) => bot.self)
  if (!self) {
    throw new RuntimeClientError(
      'invalid_argument',
      'Name the bot with --bot, or run this from its chat.'
    )
  }
  return self.id
}

const label = (chat: Managed): string =>
  `${BOT_CHAT_ID_PREFIX}${chat.chatId}${chat.title ? `  ${JSON.stringify(chat.title)}` : ''}`

const manage = async (
  ctx: HandlerContext,
  body: Record<string, unknown>,
  say: (chat: Managed) => string
): Promise<Managed> => {
  const result = await callBots<Managed>(ctx.client, 'bots.chats.manage', {
    ...callerChat(),
    ...(await botParams(ctx)),
    chatId: chatFlag(ctx),
    ...body
  })
  printResult(result, ctx.json, (chat) => say(chat))
  return result.result
}

const simple =
  (action: string, done: string): CommandHandler =>
  async (ctx) => {
    await manage(ctx, { action }, (chat) => `${done} ${label(chat)}.`)
  }

/** An ISO time, or a length from now such as 2d. */
function untilOf(text: string): number {
  const length = parseBotChatAge(text)
  const at = length === null ? Date.parse(text) : Date.now() + length
  if (Number.isNaN(at) || at <= Date.now()) {
    throw new RuntimeClientError(
      'invalid_argument',
      '--until needs a time in the future, such as 2026-12-14T09:00:00Z or 2d.'
    )
  }
  return at
}

async function snooze(ctx: HandlerContext): Promise<void> {
  const until = untilOf(getRequiredStringFlag(ctx.flags, 'until'))
  const chat = (
    await callBots<Managed>(ctx.client, 'bots.chats.manage', {
      ...callerChat(),
      ...(await botParams(ctx)),
      chatId: chatFlag(ctx),
      action: 'snooze',
      until
    })
  ).result
  const automation = new Map<string, string | boolean>([
    ['name', `Snoozed: ${chat.title ?? 'chat'}`.slice(0, 80)],
    ['bot', chat.bot],
    ['once', true],
    ['by', new Date(until).toISOString()],
    ['runs-in', `chat:${chat.chatId}`],
    [
      'prompt',
      getOptionalStringFlag(ctx.flags, 'prompt') ?? 'The snooze is over: pick this chat up again.'
    ]
  ])
  try {
    const { AUTOMATION_HANDLERS } = await import('../automations/automations.js')
    await AUTOMATION_HANDLERS['automations create']({ ...ctx, flags: automation })
  } catch (error) {
    await callBots(ctx.client, 'bots.chats.manage', {
      ...callerChat(),
      ...(await botParams(ctx)),
      chatId: chat.chatId,
      action: 'wake'
    }).catch(() => undefined)
    throw error
  }
  if (!ctx.json) {
    console.log(`Snoozed ${label(chat)} until ${new Date(until).toISOString()}.`)
  }
}

async function handoff(ctx: HandlerContext): Promise<void> {
  const to = getRequiredStringFlag(ctx.flags, 'to')
  const chatId = chatFlag(ctx).replace(BOT_CHAT_ID_PREFIX, '')
  const from = await botParams(ctx)
  const listed = (
    await callBots<BotChatsResult>(ctx.client, 'bots.chats', {
      ...callerChat(),
      ...from,
      all: true
    })
  ).result
  const row = listed.chats.find((chat) => chat.id === chatId)
  if (!row) {
    throw new RuntimeClientError('invalid_argument', `${listed.bot} has no chat ${chatId}.`)
  }
  const note = getOptionalStringFlag(ctx.flags, 'note')
  const body = [
    `Handing over ${listed.bot}'s chat ${BOT_CHAT_ID_PREFIX}${row.id}${row.title ? ` ${JSON.stringify(row.title)}` : ''}.`,
    note ? `Note: ${note}` : null,
    row.lastAsked ? `Last asked: ${oneLine(row.lastAsked)}` : null,
    row.lastSaid ? `Last said: ${oneLine(row.lastSaid)}` : null
  ]
    .filter(Boolean)
    .join('\n')
  const flags = new Map<string, string | boolean>([
    ['to', `bot:${to.replace(/^bot:/, '')}`],
    ['chat', 'new'],
    ['type', 'handoff'],
    ['subject', `Handoff: ${row.title ?? 'a chat'}`.slice(0, 120)],
    ['body', body]
  ])
  await ORCHESTRATION_SEND_HANDLER['orchestration send']({ ...ctx, flags })
}

type Searched = {
  chats: { chatId: string; title: string; lastActiveAt: number; preview?: string }[]
  more: number
}

export const BOT_CHATS_MANAGE_HANDLERS: Record<string, CommandHandler> = {
  'bot chats archive': simple('archive', 'Archived'),
  'bot chats unarchive': simple('unarchive', 'Brought back'),
  'bot chats pin': simple('pin', 'Pinned'),
  'bot chats unpin': simple('unpin', 'Unpinned'),
  'bot chats rename': async (ctx) => {
    const title = getRequiredStringFlag(ctx.flags, 'title')
    await manage(ctx, { action: 'rename', title }, (chat) => `Renamed to ${label(chat)}.`)
  },
  'bot chats tag': async (ctx) => {
    const add = getRepeatedStringFlag(ctx.flags, 'add')
    const remove = getRepeatedStringFlag(ctx.flags, 'remove')
    if (add.length === 0 && remove.length === 0) {
      throw new RuntimeClientError('invalid_argument', 'Give --add <tag> or --remove <tag>.')
    }
    const say = (chat: Managed): string =>
      `${label(chat)} tags: ${chat.tags.length ? chat.tags.join(', ') : 'none'}.`
    if (add.length > 0) {
      await manage(ctx, { action: 'tag', tags: add }, say)
    }
    if (remove.length > 0) {
      await manage(ctx, { action: 'untag', tags: remove }, say)
    }
  },
  'bot chats search': async (ctx) => {
    const query = getRequiredStringFlag(ctx.flags, 'query')
    const limit = getOptionalNumberFlag(ctx.flags, 'limit')
    const result = await callBots<Searched>(ctx.client, 'bots.chats.search', {
      botId: await botIdOf(ctx),
      query,
      ...(limit ? { limit } : {})
    })
    printResult(result, ctx.json, (value) =>
      value.chats.length === 0
        ? 'No chat matches.'
        : [
            ...value.chats.map(
              (chat) =>
                `${BOT_CHAT_ID_PREFIX}${chat.chatId}  ${JSON.stringify(chat.title)}  active ${ago(chat.lastActiveAt, Date.now())}${chat.preview ? `\n  ${oneLine(chat.preview)}` : ''}`
            ),
            ...(value.more > 0 ? [`${value.more} more; narrow the query.`] : [])
          ].join('\n')
    )
  },
  'bot chats tidy': async (ctx) => {
    const olderThan = getRequiredStringFlag(ctx.flags, 'older-than')
    const olderThanMs = parseBotChatAge(olderThan)
    if (olderThanMs === null) {
      throw new RuntimeClientError(
        'invalid_argument',
        '--older-than takes a length such as 30d, 12h or 2w.'
      )
    }
    const result = await callBots<{
      bot: string
      applied: boolean
      chats: { id: string; title: string | null; lastActivityAt: number }[]
    }>(ctx.client, 'bots.chats.tidy', {
      ...callerChat(),
      ...(await botParams(ctx)),
      olderThanMs,
      ...(ctx.flags.has('apply') ? { apply: true } : {})
    })
    printResult(result, ctx.json, (value) => {
      if (value.chats.length === 0) {
        return `No chat of ${value.bot} has been idle for ${olderThan}.`
      }
      const lines = value.chats.map(
        (chat) =>
          `${BOT_CHAT_ID_PREFIX}${chat.id}  ${JSON.stringify(chat.title ?? '(untitled)')}  active ${ago(chat.lastActivityAt, Date.now())}`
      )
      return value.applied
        ? [`Archived ${lines.length} chats:`, ...lines].join('\n')
        : [
            `${lines.length} chats idle for ${olderThan} would be archived:`,
            ...lines,
            `Show your owner this list, then run: orca bot chats tidy --older-than ${olderThan} --apply`
          ].join('\n')
    })
  },
  'bot chats auto-archive': async (ctx) => {
    const days = getOptionalNumberFlag(ctx.flags, 'days')
    if (days !== undefined && (!Number.isInteger(days) || days <= 0)) {
      throw new RuntimeClientError('invalid_argument', '--days takes a whole number of days.')
    }
    const result = await callBots<{ bot: string; days: number | null }>(
      ctx.client,
      'bots.chats.autoArchive',
      {
        ...callerChat(),
        ...(await botParams(ctx)),
        ...(ctx.flags.has('off') ? { days: null } : days !== undefined ? { days } : {})
      }
    )
    printResult(result, ctx.json, (value) =>
      value.days === null
        ? `${value.bot} archives no chat by itself.`
        : `${value.bot} archives chats idle for ${value.days} days.`
    )
  },
  'bot chats snooze': snooze,
  'bot chats handoff': handoff,
  'bot chats delete': async (ctx) => {
    const chat = getOptionalStringFlag(ctx.flags, 'chat')
    const reason = getOptionalStringFlag(ctx.flags, 'reason')
    const result = await callBots<{ offered: boolean; message: string }>(
      ctx.client,
      'bots.chats.deleteOffer',
      {
        ...callerChat(),
        ...(await botParams(ctx)),
        ...(chat ? { chatId: chat } : {}),
        ...(reason ? { reason } : {})
      }
    )
    printResult(result, ctx.json, (value) => value.message)
  }
}
