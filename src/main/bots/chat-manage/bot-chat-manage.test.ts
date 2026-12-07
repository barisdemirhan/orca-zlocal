import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { BotChatMetaStore } from './bot-chat-meta-store'
import { botChatDeleteBlocker } from './bot-chat-delete-guard'
import type { BotItemOpenWork } from '../../../shared/bots/bot-item-open-work'

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('BotChatMetaStore', () => {
  it('keeps marks across a reopen and drops a chat left with none', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'bot-chat-manage-'))
    dirs.push(dir)
    const file = join(dir, 'bot-chat-manage.json')
    const store = new BotChatMetaStore(file)
    await store.update('bot-1', 'chat-1', (meta) => ({ ...meta, pinnedAt: 5, tags: ['Billing'] }))
    await store.update('bot-1', 'chat-2', (meta) => ({ ...meta, archivedAt: 9 }))
    await store.update('bot-1', 'chat-2', ({ archivedAt: _a, ...meta }) => meta)
    await store.setAutoArchiveDays('bot-1', 30)

    const marks = await new BotChatMetaStore(file).get('bot-1')
    expect(marks).toEqual({
      chats: { 'chat-1': { pinnedAt: 5, tags: ['billing'] } },
      autoArchiveDays: 30
    })
  })
})

describe('botChatDeleteBlocker', () => {
  const none: BotItemOpenWork = { pullRequests: [], workers: [], automations: [] }

  it('blocks a chat with an open item or open work and allows one with neither', () => {
    expect(botChatDeleteBlocker([{ status: 'working', openWork: none }])).toMatch(/open item/)
    expect(botChatDeleteBlocker([{ status: 'done', openWork: none }])).toBeNull()
    expect(botChatDeleteBlocker([])).toBeNull()
    const worker = { ref: 'w', latest: null, title: null, state: 'working' as const }
    expect(
      botChatDeleteBlocker([{ status: 'done', openWork: { ...none, workers: [worker] } }])
    ).toMatch(/open work/)
  })
})
