import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

const botSelector = {
  /** With none, the calling chat's bot. */
  botId: z.string().optional(),
  callerSessionId: z.string().optional()
}

export const BOT_CHAT_MANAGE_ACTIONS = [
  'archive',
  'unarchive',
  'pin',
  'unpin',
  'tag',
  'untag',
  'rename',
  'snooze',
  'wake'
] as const

/** One change to one chat of a bot. `snooze` marks the chat snoozed; the reminder itself is an
 *  automation the caller creates. */
export const BotChatManage = lazyZodSchema(() =>
  z.object({
    ...botSelector,
    chatId: z.string().min(1),
    action: z.enum(BOT_CHAT_MANAGE_ACTIONS),
    tags: z.array(z.string().max(80)).max(20).optional(),
    title: z.string().trim().min(1).max(200).optional(),
    until: z.number().optional()
  })
)

/** Archive chats idle longer than `olderThanMs`; without `apply` it only lists them. */
export const BotChatTidy = lazyZodSchema(() =>
  z.object({
    ...botSelector,
    olderThanMs: z.number().int().positive(),
    apply: z.boolean().optional()
  })
)

/** A bot's auto-archive rule: `days` sets it, null clears it, absent reads it. */
export const BotChatAutoArchive = lazyZodSchema(() =>
  z.object({ ...botSelector, days: z.number().int().positive().max(3650).nullable().optional() })
)

/** The bot asks its owner to delete `chatId` (default: the calling chat). */
export const BotChatDeleteOffer = lazyZodSchema(() =>
  z.object({
    ...botSelector,
    chatId: z.string().optional(),
    reason: z.string().max(300).optional()
  })
)

/** The owner accepted a delete card. */
export const BotChatDeleteConfirm = lazyZodSchema(() =>
  z.object({ botId: z.string().min(1), chatId: z.string().min(1) })
)

/** The owner hands a chat to another bot, with a note. */
export const BotChatHandoff = lazyZodSchema(() =>
  z.object({
    botId: z.string().min(1),
    chatId: z.string().min(1),
    toBotId: z.string().min(1),
    note: z.string().max(2000).optional()
  })
)

/** Extra `bots.chats` list filters. */
export const BOT_CHATS_LIST_FILTER_FIELDS = {
  archived: z.boolean().optional(),
  tag: z.string().max(80).optional()
}

/** The `orca bot chats` words that change a chat; a read-only run may not use them. */
export const BOT_CHAT_CHANGE_VERBS: ReadonlySet<string> = new Set([
  'archive',
  'unarchive',
  'pin',
  'unpin',
  'rename',
  'tag',
  'tidy',
  'auto-archive',
  'snooze',
  'handoff',
  'delete'
])
