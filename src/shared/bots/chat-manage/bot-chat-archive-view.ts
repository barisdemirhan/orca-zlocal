import { botChatArchived, type BotChatMeta } from './bot-chat-meta'

/** The chats the Chats tab lists up top and the archived ones beneath, narrowed to `tag` when set;
 *  `tags` is every tag in use, so the filter offers them all whatever is picked. */
export function splitArchivedBotChats<T extends BotChatMeta & { origin: string }>(
  chats: readonly T[],
  tag: string | null,
  now: number = Date.now()
): { active: T[]; archived: T[]; tags: string[] } {
  const tags = [...new Set(chats.flatMap((chat) => chat.tags ?? []))].toSorted()
  const picked = tag === null ? chats : chats.filter((chat) => chat.tags?.includes(tag))
  return {
    // Pinned chats lead, each group keeping the order it came in.
    active: picked
      .filter((chat) => !botChatArchived(chat, now))
      .toSorted((a, b) => Number(b.pinnedAt !== undefined) - Number(a.pinnedAt !== undefined)),
    archived: picked.filter((chat) => botChatArchived(chat, now)),
    tags
  }
}
