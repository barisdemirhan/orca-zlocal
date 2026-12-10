// The owner's words in a chat settle that chat's Needs you items, as a card answer would.
import { eventRecordOf } from './bot-items-rows'
import type { BotItemOwnerActor } from './bot-items-input'
import type { BotItemsRemote } from './bot-items-ops'
import type { BotItemRecord } from './bot-items-schema'
import { BotItemsWrites } from './bot-items-writes'

type ChangedItem = Pick<BotItemRecord, 'uid' | 'ownerBotId'>

export class BotItemsOwnerChat extends BotItemsWrites {
  /** The owner wrote in a chat: its Needs you items the bot moved there go back to it, as a card
   *  answer would. The chat carries the words, so nothing is mailed; a bot still waiting asks again. */
  ownerChatTurn(
    botIds: readonly string[],
    chatIds: readonly string[],
    actor: BotItemOwnerActor,
    now = Date.now()
  ): ChangedItem[] {
    if (botIds.length === 0 || chatIds.length === 0) {
      return []
    }
    return this.transaction(() => {
      const rows = this.db
        .prepare(
          `SELECT uid, owner_bot_id FROM items WHERE owner_bot_id IN (SELECT value FROM json_each(?))
             AND status = 'needs_you' AND chat_id IN (SELECT value FROM json_each(?))`
        )
        .all(JSON.stringify(botIds), JSON.stringify(chatIds))
      const moved: ChangedItem[] = []
      for (const row of rows) {
        const uid = String(row.uid)
        // The owner's own Needs you move is a note to self: a chat message doesn't settle it.
        if (this.ownerMovedToNeedsYou(uid)) {
          continue
        }
        this.endSnooze(uid, actor, now)
        this.writeStatus(uid, 'working', null, actor, now)
        this.appendEvent(
          uid,
          'status',
          actor,
          { from: 'needs_you', to: 'working', cause: 'chat' },
          false,
          now
        )
        moved.push({ uid, ownerBotId: String(row.owner_bot_id) })
      }
      return moved
    })
  }

  private ownerMovedToNeedsYou(uid: string): boolean {
    const row = this.db
      .prepare(
        `SELECT * FROM item_events WHERE item_uid = ? AND kind = 'status'
           AND json_extract(data, '$.to') = 'needs_you' ORDER BY id DESC LIMIT 1`
      )
      .get(uid)
    return row !== undefined && eventRecordOf(row).actor.kind === 'owner'
  }
}

/** The owner wrote in this chat on this host: its Needs you items go back to the bot, and the hub
 *  re-reads them. */
export async function moveChatNeedsYouItems(
  host: {
    existingStore: (startUsageLimitWaits?: boolean) => Promise<BotItemsRemote | null>
    chatRootOf: (sessionId: string) => string
    changed: (items: readonly ChangedItem[]) => void
  },
  botIds: readonly string[],
  sessionId: string
): Promise<void> {
  const store = botIds.length > 0 ? await host.existingStore(false) : null
  if (!store) {
    return
  }
  const chatIds = [...new Set([sessionId, host.chatRootOf(sessionId)])]
  host.changed(await store.ownerChatTurn(botIds, chatIds, { kind: 'owner' }))
}
