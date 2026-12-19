import { afterEach, expect, it } from 'vitest'
import SyncDatabase from '../sqlite/sync-database'
import { ensureKeptWaitingAsks } from './bot-item-waiting-ask-keep'
import type { BotItemBotActor, BotItemOwnerActor } from './bot-items-input'
import { migrateBotItems } from './bot-items-schema'
import { BotItemsStore } from './bot-items-store'

// The owner writing in a chat settles that chat's Needs you items the bot asked, without mail; an item
// the owner parked in Needs you, or one in another chat, stays.

const NOW = 1_800_000_000_000
const AGENT: BotItemBotActor = { kind: 'bot', botId: 'agent', chatId: 'chat' }
const OWNER: BotItemOwnerActor = { kind: 'owner' }

const stores: BotItemsStore[] = []
afterEach(() => stores.splice(0).forEach((store) => store.dispose()))

it('moves only the bot-asked Needs you items of the chat written in', () => {
  const db = new SyncDatabase(':memory:')
  migrateBotItems(db)
  ensureKeptWaitingAsks(db)
  const store = new BotItemsStore(db, false)
  stores.push(store)
  const add = (chatId: string) =>
    store.add(
      {
        ownerBotId: AGENT.botId,
        chatId,
        source: { kind: 'home', title: null },
        title: `Item in ${chatId}`,
        status: 'working',
        links: []
      },
      { ...AGENT, chatId },
      NOW
    ).uid
  const asked = add('chat')
  const parked = add('chat')
  const elsewhere = add('other')
  store.set(asked, { status: 'needs_you', comment: 'Which host?' }, AGENT, NOW)
  store.set(
    elsewhere,
    { status: 'needs_you', comment: 'Which host?' },
    { ...AGENT, chatId: 'other' },
    NOW
  )
  store.ownerStatus({ uids: [parked], to: 'needs_you' }, OWNER, NOW)
  store.markMailSent(
    store.owedMail(0).mails.flatMap((mail) => mail.changes.map(({ event }) => event.id))
  )

  const moved = store.ownerChatTurn([AGENT.botId], ['chat'], OWNER, NOW + 1)

  expect(moved).toEqual([{ uid: asked, ownerBotId: AGENT.botId }])
  expect(store.get(asked)!.status).toBe('working')
  expect(store.get(asked)!.questionEvent).toBeNull()
  expect(store.get(parked)!.status).toBe('needs_you')
  expect(store.get(elsewhere)!.status).toBe('needs_you')
  expect(store.events(asked, 0, 200).at(-1)!.data).toEqual({
    from: 'needs_you',
    to: 'working',
    cause: 'chat'
  })
  expect(store.owedMail(0).mails).toEqual([])
})
