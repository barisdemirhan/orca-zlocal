import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AgentJournalMessageItem } from '../../shared/agent-session/journal/agent-session-journal-types'
import { type BotRecentChat, botRecentChatsSection } from './bot-recent-chats'
import { createBotTurnContext } from './bot-turn-context'
import type { BotLaunchContext } from './bot-turn-given'
import { HELD_BOT_RULES, TAKEN } from './bot-turn-rules.test-fixture'

const FOLDER = '/home/me/.orca/bots/scout'
const SOUL = '# Scout\n\nWatches backups and reports what changed.'
const MEMORY = '# Memory\n\n- 2026-11-24T10:00:00+03:00 — Backups run at 03:00.'
const HOUR = 60 * 60 * 1000
const OTHER_CHAT: BotRecentChat = {
  id: 'chat-2',
  title: 'Scout · Sentry run 13',
  lastActivityAt: 0,
  lastSaid: 'Nothing new since the last run.',
  workers: [],
  self: false
}
const said: AgentJournalMessageItem = {
  kind: 'message',
  role: 'user',
  blocks: [{ type: 'text', text: 'Run the hourly check.' }]
}
const conversation: BotLaunchContext = { root: 'codex:"thread-1"', resets: '[null,null,null]' }

/** A bot chat whose agent is launched and resumed for each automation run, as cb's hourly runs do. */
function hourlyChat() {
  const files = new Map([
    [join(FOLDER, 'SOUL.md'), SOUL],
    [join(FOLDER, 'MEMORY.md'), MEMORY]
  ])
  let now = 0
  const fs = {
    readText: async (path: string) => files.get(path) ?? null,
    replaceText: async () => true,
    writeText: async () => true
  }
  // The other chats' section as a turn reads it: only "Nh ago" moves from run to run.
  const context = createBotTurnContext(
    fs,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    async () => botRecentChatsSection('Scout', [OTHER_CHAT], now)
  )
  const launch = (delivered: boolean, launchContext: BotLaunchContext | null) =>
    context.launched(
      's1',
      'bot-1',
      FOLDER,
      { soul: SOUL, memory: MEMORY },
      delivered,
      {
        ...HELD_BOT_RULES,
        delivered
      },
      launchContext
    )
  /** A turn on the running agent: what it is sent, now taken. */
  const turn = async (): Promise<string> => {
    const plan = await context.plan('s1', said, HELD_BOT_RULES.recorded)
    plan?.given(TAKEN)
    return plan?.text ?? ''
  }
  return {
    launch,
    turn,
    /** The next hourly run: an hour later, its agent resumed onto the same conversation. */
    nextRun: async (launchContext: BotLaunchContext = conversation) => {
      now += HOUR
      launch(false, launchContext)
      return turn()
    },
    editSoul: (text: string) => files.set(join(FOLDER, 'SOUL.md'), text)
  }
}

describe('a bot chat resumed for each run', () => {
  it('is not sent an unchanged SOUL.md, MEMORY.md or chats list again', async () => {
    const chat = hourlyChat()
    // The chat's first run: a new conversation, given the files in its prompt, has no root yet.
    chat.launch(true, { ...conversation, root: null })
    expect(await chat.turn()).toContain('your other chats active')
    for (let run = 0; run < 3; run += 1) {
      const sent = await chat.nextRun()
      expect(sent).not.toContain('SOUL.md was updated')
      expect(sent).not.toContain('MEMORY.md changed')
      expect(sent).not.toContain('your other chats active')
    }
  })

  it('is sent SOUL.md once when it changed, and not on the run after', async () => {
    const chat = hourlyChat()
    chat.launch(true, { ...conversation, root: null })
    await chat.turn()
    await chat.nextRun()
    chat.editSoul(`${SOUL}\n\n- Report in Turkish.`)
    const changed = await chat.nextRun()
    expect(changed).toContain('SOUL.md was updated')
    expect(changed).toContain('- Report in Turkish.')
    expect(await chat.nextRun()).not.toContain('SOUL.md was updated')
  })

  it('is sent SOUL.md and MEMORY.md again after a rewind could have dropped them', async () => {
    const chat = hourlyChat()
    chat.launch(true, { ...conversation, root: null })
    await chat.turn()
    const sent = await chat.nextRun({ ...conversation, resets: '[null,"rewind-1","done"]' })
    expect(sent).toContain('SOUL.md was updated')
    expect(sent).toContain('MEMORY.md')
  })

  it('is sent SOUL.md again when the launch cannot say which conversation it resumes', async () => {
    const chat = hourlyChat()
    chat.launch(true, conversation)
    await chat.turn()
    chat.launch(false, null)
    expect(await chat.turn()).toContain('SOUL.md was updated')
  })
})
