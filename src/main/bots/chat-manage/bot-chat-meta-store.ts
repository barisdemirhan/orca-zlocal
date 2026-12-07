// Each bot's chat marks (archived, pinned, tags, snoozed) and its auto-archive rule. One file beside
// the profile, so managing chats never rewrites a chat record.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { lazyZodSchema } from '../../../shared/schema/lazy-zod-schema'
import { writeFileAtomically } from '../../filesystem/atomic-file-publication'
import { getProfileUserDataPath } from '../../orca-profiles/profile-storage-paths'
import {
  botChatMetaIsEmpty,
  normalizeBotChatTags,
  type BotChatMeta
} from '../../../shared/bots/chat-manage/bot-chat-meta'

const MetaSchema = z.object({
  archivedAt: z.number().optional().catch(undefined),
  pinnedAt: z.number().optional().catch(undefined),
  snoozeUntil: z.number().optional().catch(undefined),
  tags: z.array(z.string()).optional().catch(undefined)
})

const BotEntrySchema = z.object({
  chats: z.record(z.string(), MetaSchema.optional().catch(undefined)).catch({}),
  autoArchiveDays: z.number().int().positive().optional().catch(undefined)
})

const FileSchema = lazyZodSchema(() =>
  z.object({ bots: z.record(z.string(), BotEntrySchema.optional().catch(undefined)) })
)

export type BotChatMarks = {
  chats: Record<string, BotChatMeta>
  autoArchiveDays?: number
}

type Bots = Record<string, BotChatMarks>

export class BotChatMetaStore {
  private writes: Promise<unknown> = Promise.resolve()

  constructor(private readonly file: string) {}

  async get(botId: string): Promise<BotChatMarks> {
    return (await this.read())[botId] ?? { chats: {} }
  }

  /** Changes one chat's marks; a chat left with none is dropped from the file. */
  update(botId: string, chatId: string, change: (meta: BotChatMeta) => BotChatMeta): Promise<void> {
    return this.change(botId, (marks) => {
      const next = change({ ...marks.chats[chatId] })
      const tags = next.tags ? normalizeBotChatTags(next.tags) : undefined
      const meta: BotChatMeta = { ...next, ...(tags ? { tags } : {}) }
      const { [chatId]: _old, ...rest } = marks.chats
      return { ...marks, chats: botChatMetaIsEmpty(meta) ? rest : { ...rest, [chatId]: meta } }
    })
  }

  /** Archives many chats in one write. */
  archiveMany(botId: string, chatIds: readonly string[], at: number): Promise<void> {
    return this.change(botId, (marks) => {
      const chats = { ...marks.chats }
      for (const id of chatIds) {
        chats[id] = { ...chats[id], archivedAt: at }
        delete chats[id].snoozeUntil
      }
      return { ...marks, chats }
    })
  }

  setAutoArchiveDays(botId: string, days: number | null): Promise<void> {
    return this.change(botId, (marks) => {
      const { autoArchiveDays: _old, ...rest } = marks
      return days === null ? rest : { ...rest, autoArchiveDays: days }
    })
  }

  /** After a chat is deleted or its bot is. */
  forgetChat(botId: string, chatId: string): Promise<void> {
    return this.change(botId, (marks) => {
      const { [chatId]: _gone, ...chats } = marks.chats
      return chatId in marks.chats ? { ...marks, chats } : marks
    })
  }

  private change(botId: string, next: (marks: BotChatMarks) => BotChatMarks): Promise<void> {
    const write = this.writes.then(async () => {
      const bots = await this.read()
      const before = bots[botId] ?? { chats: {} }
      const after = next(before)
      if (after === before) {
        return
      }
      const { [botId]: _old, ...others } = bots
      const empty = Object.keys(after.chats).length === 0 && after.autoArchiveDays === undefined
      writeFileAtomically(
        this.file,
        JSON.stringify({ bots: empty ? others : { ...others, [botId]: after } })
      )
    })
    this.writes = write.catch(() => undefined)
    return write
  }

  /** An unreadable or malformed file reads as no marks. */
  private async read(): Promise<Bots> {
    const text = await readFile(this.file, 'utf8').catch(() => null)
    if (text === null) {
      return {}
    }
    try {
      const parsed = FileSchema.safeParse(JSON.parse(text))
      if (!parsed.success) {
        return {}
      }
      return Object.fromEntries(
        Object.entries(parsed.data.bots).flatMap(([id, entry]) =>
          entry
            ? [
                [
                  id,
                  {
                    chats: Object.fromEntries(
                      Object.entries(entry.chats).flatMap(([chat, meta]) =>
                        meta ? [[chat, meta as BotChatMeta]] : []
                      )
                    ),
                    ...(entry.autoArchiveDays ? { autoArchiveDays: entry.autoArchiveDays } : {})
                  }
                ] as const
              ]
            : []
        )
      )
    } catch {
      return {}
    }
  }
}

let shared: BotChatMetaStore | null = null

/** The host's one store, opened on first use. */
export function botChatMetaStore(): BotChatMetaStore {
  shared ??= new BotChatMetaStore(join(getProfileUserDataPath(), 'bot-chat-manage.json'))
  return shared
}
