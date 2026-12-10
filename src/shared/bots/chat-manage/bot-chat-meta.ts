// What the owner or a bot keeps about a chat besides its conversation: archived, pinned, tagged,
// snoozed. Kept apart from the chat records, so it can be dropped without touching them.

export type BotChatMeta = {
  archivedAt?: number
  pinnedAt?: number
  tags?: string[]
  /** Archived until then; the chat comes back when it passes. */
  snoozeUntil?: number
}

export const BOT_CHAT_TAGS_MAX = 8
export const BOT_CHAT_TAG_MAX_LENGTH = 32

/** A tag as stored: lowercase words joined by dashes; null when nothing is left of it. */
export function normalizeBotChatTag(raw: string): string | null {
  const tag = raw
    .trim()
    .toLowerCase()
    .replace(/[\s,]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BOT_CHAT_TAG_MAX_LENGTH)
  return tag.length > 0 ? tag : null
}

export function normalizeBotChatTags(raw: readonly string[]): string[] {
  const tags = raw.flatMap((entry) => normalizeBotChatTag(entry) ?? [])
  return [...new Set(tags)].slice(0, BOT_CHAT_TAGS_MAX)
}

const AGE_UNITS_MS: Record<string, number> = {
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 7 * 86_400_000
}

/** `90m`, `12h`, `30d` or `2w` as milliseconds; null for anything else. */
export function parseBotChatAge(text: string): number | null {
  const match = /^(\d+)\s*([mhdw])$/i.exec(text.trim())
  const count = match ? Number(match[1]) : 0
  return match && count > 0 ? count * AGE_UNITS_MS[match[2].toLowerCase()] : null
}

/** Whether the chat is archived now: archived, and not snoozed past its time. */
export function botChatArchived(meta: BotChatMeta | undefined, now: number): boolean {
  return (
    meta?.archivedAt !== undefined && !(meta.snoozeUntil !== undefined && meta.snoozeUntil <= now)
  )
}

export function botChatMetaIsEmpty(meta: BotChatMeta): boolean {
  return (
    meta.archivedAt === undefined &&
    meta.pinnedAt === undefined &&
    meta.snoozeUntil === undefined &&
    (meta.tags?.length ?? 0) === 0
  )
}

/** The fields a list row carries for a chat's meta. */
export function botChatMetaFields(meta: BotChatMeta | undefined): BotChatMeta {
  return meta
    ? {
        ...(meta.archivedAt !== undefined ? { archivedAt: meta.archivedAt } : {}),
        ...(meta.pinnedAt !== undefined ? { pinnedAt: meta.pinnedAt } : {}),
        ...(meta.snoozeUntil !== undefined ? { snoozeUntil: meta.snoozeUntil } : {}),
        ...(meta.tags?.length ? { tags: meta.tags } : {})
      }
    : {}
}

/** A bot's saved rule: chats idle longer than this many days archive themselves. */
export const BOT_CHAT_AUTO_ARCHIVE_MAX_DAYS = 3650
