// Changes to a bot's chats that its owner or the bot asks for: archive, pin, tag, snooze, rename,
// tidy, and the owner-approved delete.
import type { Bot } from '../../../shared/bot-types'
import type { BotChatRow } from '../../../shared/bots/bot-chat-row'
import { BOT_CHAT_ID_PREFIX } from '../../../shared/bots/bot-chat-row'
import {
  botChatArchived,
  normalizeBotChatTags,
  type BotChatMeta
} from '../../../shared/bots/chat-manage/bot-chat-meta'
import type { BOT_CHAT_MANAGE_ACTIONS } from '../../../shared/bots/chat-manage/bot-chat-manage-params'
import { getStructuredAgentSessionHost } from '../../native-chat/agent-session-wire/host/structured-agent-session-registry'
import { deleteOrcaChat } from '../../native-chat/chat-deletion/orca-chat-delete'
import type { OrcaRuntimeService } from '../../runtime/orca-runtime'
import { InvalidArgumentError } from '../../runtime/rpc/core'
import { botChatTakingMail, readBotChats } from '../../runtime/rpc/methods/bots-chats'
import { botChatDeleteBlocker, readBotChatItemWork } from './bot-chat-delete-guard'
import { botChatMetaStore } from './bot-chat-meta-store'

type Action = (typeof BOT_CHAT_MANAGE_ACTIONS)[number]

/** One of the bot's chats by the id `orca bot chats` prints, closed ones included. */
export async function botChatRowOf(
  runtime: OrcaRuntimeService,
  bot: Bot,
  raw: string,
  callerSessionId: string | null = null
): Promise<BotChatRow> {
  const id = raw.trim().startsWith(BOT_CHAT_ID_PREFIX)
    ? raw.trim().slice(BOT_CHAT_ID_PREFIX.length)
    : raw.trim()
  const row = (await readBotChats(runtime, bot, callerSessionId, true)).find(
    (chat) => chat.id === id
  )
  if (!row) {
    throw new InvalidArgumentError(
      `${bot.name} has no chat ${id}. \`orca bot chats --bot ${bot.name}\` lists them.`
    )
  }
  return row
}

function refuseHome(row: BotChatRow, what: string): void {
  if (row.home) {
    throw new InvalidArgumentError(`A Home Chat can't be ${what}.`)
  }
}

function changeOf(
  action: Action,
  input: { tags?: string[]; until?: number },
  now: number
): (meta: BotChatMeta) => BotChatMeta {
  const tags = normalizeBotChatTags(input.tags ?? [])
  return (meta) => {
    const { archivedAt: _a, snoozeUntil: _s, pinnedAt: _p, ...rest } = meta
    switch (action) {
      case 'archive':
        return {
          ...rest,
          ...(meta.pinnedAt !== undefined ? { pinnedAt: meta.pinnedAt } : {}),
          archivedAt: now
        }
      case 'snooze':
        return {
          ...rest,
          ...(meta.pinnedAt !== undefined ? { pinnedAt: meta.pinnedAt } : {}),
          archivedAt: now,
          snoozeUntil: input.until
        }
      case 'pin':
        return {
          ...rest,
          ...(meta.archivedAt !== undefined ? { archivedAt: meta.archivedAt } : {}),
          ...(meta.snoozeUntil !== undefined ? { snoozeUntil: meta.snoozeUntil } : {}),
          pinnedAt: now
        }
      case 'unpin':
        return {
          ...rest,
          ...(meta.archivedAt !== undefined ? { archivedAt: meta.archivedAt } : {}),
          ...(meta.snoozeUntil !== undefined ? { snoozeUntil: meta.snoozeUntil } : {})
        }
      case 'tag':
        return { ...meta, tags: [...(meta.tags ?? []), ...tags] }
      case 'untag':
        return {
          ...meta,
          tags: tags.length > 0 ? (meta.tags ?? []).filter((tag) => !tags.includes(tag)) : []
        }
      default:
        return meta.pinnedAt !== undefined ? { ...rest, pinnedAt: meta.pinnedAt } : rest
    }
  }
}

export type BotChatManageInput = {
  chatId: string
  action: Action
  tags?: string[]
  title?: string
  until?: number
}

/** Applies one change to one chat; returns what the chat is now. */
export async function manageBotChat(
  runtime: OrcaRuntimeService,
  bot: Bot,
  input: BotChatManageInput,
  callerSessionId: string | null,
  now = Date.now()
): Promise<{
  chatId: string
  title: string | null
  archived: boolean
  pinned: boolean
  tags: string[]
  snoozeUntil?: number
}> {
  const row = await botChatRowOf(runtime, bot, input.chatId, callerSessionId)
  if (input.action === 'archive' || input.action === 'snooze') {
    refuseHome(row, input.action === 'archive' ? 'archived' : 'snoozed')
  }
  if (input.action === 'snooze' && (input.until === undefined || input.until <= now)) {
    throw new InvalidArgumentError('Snooze needs a time in the future.')
  }
  if (input.action === 'tag' && !input.tags?.length) {
    throw new InvalidArgumentError('Name at least one tag.')
  }
  let title = row.title
  if (input.action === 'rename') {
    if (!input.title) {
      throw new InvalidArgumentError('Give the new title.')
    }
    const live = await botChatTakingMail(runtime, bot, row.id)
    const host = getStructuredAgentSessionHost()
    if (
      !live ||
      !host ||
      !(await host.setUserConversationName(live.sessionId, input.title, 'rename'))
    ) {
      throw new InvalidArgumentError('That chat is closed and can not be renamed.')
    }
    title = input.title
  } else {
    await botChatMetaStore().update(bot.id, row.id, changeOf(input.action, input, now))
  }
  runtime.notifyBotsChanged({ botIds: [bot.id], kinds: ['chats'] })
  const meta = (await botChatMetaStore().get(bot.id)).chats[row.id]
  return {
    chatId: row.id,
    title,
    archived: botChatArchived(meta, now),
    pinned: meta?.pinnedAt !== undefined,
    tags: meta?.tags ?? [],
    ...(meta?.snoozeUntil !== undefined ? { snoozeUntil: meta.snoozeUntil } : {})
  }
}

/** Chats idle for `olderThanMs` that tidy would archive; never a Home, the asking chat or a pinned one. */
export async function botChatsToTidy(
  runtime: OrcaRuntimeService,
  bot: Bot,
  olderThanMs: number,
  callerSessionId: string | null,
  now = Date.now()
): Promise<BotChatRow[]> {
  const marks = await botChatMetaStore().get(bot.id)
  return (await readBotChats(runtime, bot, callerSessionId, true)).filter(
    (row) =>
      !row.home &&
      !row.self &&
      !botChatArchived(marks.chats[row.id], now) &&
      marks.chats[row.id]?.pinnedAt === undefined &&
      now - row.lastActivityAt > olderThanMs
  )
}

export async function tidyBotChats(
  runtime: OrcaRuntimeService,
  bot: Bot,
  input: { olderThanMs: number; apply?: boolean },
  callerSessionId: string | null
): Promise<{
  bot: string
  applied: boolean
  chats: { id: string; title: string | null; lastActivityAt: number }[]
}> {
  const rows = await botChatsToTidy(runtime, bot, input.olderThanMs, callerSessionId)
  const apply = input.apply === true && rows.length > 0
  if (apply) {
    await botChatMetaStore().archiveMany(
      bot.id,
      rows.map((row) => row.id),
      Date.now()
    )
    runtime.notifyBotsChanged({ botIds: [bot.id], kinds: ['chats'] })
  }
  return {
    bot: bot.name,
    applied: apply,
    chats: rows.map(({ id, title, lastActivityAt }) => ({ id, title, lastActivityAt }))
  }
}

/** Why `row` may not be deleted now, or null; the host's own refusals (Home, workers) come with the delete. */
export async function botChatDeleteRefusal(
  runtime: OrcaRuntimeService,
  bot: Bot,
  row: BotChatRow,
  signal?: AbortSignal
): Promise<string | null> {
  if (row.home) {
    return "A Home Chat can't be deleted."
  }
  return botChatDeleteBlocker(await readBotChatItemWork(runtime, bot.id, row.id, signal))
}

const DELETE_REFUSALS: Record<string, string> = {
  workers: 'It still has workers running.',
  home: "A Home Chat can't be deleted.",
  group: "A group room's chat can't be deleted.",
  'not-found': 'That chat is already gone.',
  unavailable: 'Orca could not delete it right now.'
}

/** The owner accepted the card: deletes the chat if it is still free of open work. */
export async function deleteBotChat(
  runtime: OrcaRuntimeService,
  bot: Bot,
  chatId: string,
  signal?: AbortSignal
): Promise<void> {
  const row = await botChatRowOf(runtime, bot, chatId)
  const refusal = await botChatDeleteRefusal(runtime, bot, row, signal)
  if (refusal) {
    throw new InvalidArgumentError(refusal)
  }
  const result = await deleteOrcaChat(runtime, row.id)
  if (result.outcome === 'refused') {
    throw new InvalidArgumentError(DELETE_REFUSALS[result.reason] ?? 'Orca could not delete it.')
  }
  await botChatMetaStore().forgetChat(bot.id, row.id)
  runtime.notifyBotsChanged({ botIds: [bot.id], kinds: ['chats'] })
}
