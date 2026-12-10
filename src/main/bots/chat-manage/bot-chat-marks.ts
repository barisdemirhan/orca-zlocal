// Puts a bot's chat marks (archived, pinned, tags, snoozed) on its chat lists, and applies its
// auto-archive rule while it does.
import type { BotChatRow } from '../../../shared/bots/bot-chat-row'
import type { BotChatTreeRead } from '../../../shared/bots/bot-chat-tree'
import {
  botChatArchived,
  botChatMetaFields,
  normalizeBotChatTag,
  type BotChatMeta
} from '../../../shared/bots/chat-manage/bot-chat-meta'
import { botChatMetaStore, type BotChatMarks } from './bot-chat-meta-store'

const DAY_MS = 86_400_000

/** The chats the rule archives now; never a Home, the asking chat, a pinned or a running one. */
export function chatsIdleForRule(
  marks: BotChatMarks,
  chats: readonly { id: string; lastActivityAt: number; keep: boolean }[],
  now: number
): string[] {
  const days = marks.autoArchiveDays
  if (days === undefined) {
    return []
  }
  return chats
    .filter(
      (chat) =>
        !chat.keep &&
        marks.chats[chat.id]?.pinnedAt === undefined &&
        marks.chats[chat.id]?.archivedAt === undefined &&
        now - chat.lastActivityAt > days * DAY_MS
    )
    .map((chat) => chat.id)
}

async function marksAfterRule(
  botId: string,
  chats: readonly { id: string; lastActivityAt: number; keep: boolean }[],
  now: number
): Promise<BotChatMarks> {
  const store = botChatMetaStore()
  const marks = await store.get(botId)
  const idle = chatsIdleForRule(marks, chats, now)
  if (idle.length === 0) {
    return marks
  }
  await store.archiveMany(botId, idle, now)
  return store.get(botId)
}

export type BotChatsFilter = { archived?: boolean; tag?: string }

function matchesFilter(
  meta: BotChatMeta | undefined,
  filter: BotChatsFilter,
  now: number
): boolean {
  if (botChatArchived(meta, now) !== (filter.archived === true)) {
    return false
  }
  const tag = filter.tag === undefined ? null : normalizeBotChatTag(filter.tag)
  return tag === null || (meta?.tags ?? []).includes(tag)
}

/** `bots.chats` rows with their marks; archived ones only when asked for, pinned first. */
export async function markBotChatRows(
  botId: string,
  rows: readonly BotChatRow[],
  filter: BotChatsFilter,
  now = Date.now()
): Promise<BotChatRow[]> {
  const marks = await marksAfterRule(
    botId,
    rows.map((row) => ({
      id: row.id,
      lastActivityAt: row.lastActivityAt,
      keep: row.home || row.self
    })),
    now
  )
  return rows
    .map((row) => ({ ...row, ...botChatMetaFields(marks.chats[row.id]) }))
    .filter((row) => matchesFilter(marks.chats[row.id], filter, now))
    .map((row, index) => ({ row, index }))
    .sort((a, b) => (b.row.pinnedAt ?? 0) - (a.row.pinnedAt ?? 0) || a.index - b.index)
    .map((entry) => entry.row)
}

/** The chat tree with each chat's marks; the client groups archived ones and orders pinned first. */
export async function markBotChatTree<T extends BotChatTreeRead>(
  botId: string,
  tree: T,
  now = Date.now()
): Promise<T> {
  const marks = await marksAfterRule(
    botId,
    tree.chats.map((chat) => ({
      id: chat.chatId,
      lastActivityAt: chat.lastActiveAt,
      keep:
        chat.origin === 'home' || chat.live !== 'idle' || chat.runningTotal > 0 || chat.tab === true
    })),
    now
  )
  return {
    ...tree,
    chats: tree.chats.map((chat) => ({ ...chat, ...botChatMetaFields(marks.chats[chat.chatId]) }))
  }
}
