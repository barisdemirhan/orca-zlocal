import { expect, it } from 'vitest'
import type { AgentJournalRenderItem } from '../../../../shared/agent-session/journal/agent-session-journal-types'
import { newestOpenStructuredAgentSessionAsyncQuestion } from '../../../../shared/agent-session/view/structured-agent-session-async-questions'
import { botItemNoteEntry, type BotItemNoteEntry } from '../../../../shared/bots/bot-item-note'
import { botItemAskText } from '../../../../shared/bots/bot-item-ask'
import { openJournalDomainDatabase } from '../database/journal-domain-database'
import { JOURNAL_ASYNC_QUESTION_INDEXES } from '../database/journal-async-question-index'
import { JournalSqlScope } from '../chat-reads/journal-sql-scope'
import { JournalSqlStatusContext } from './journal-sql-status-context'
import { readJournalSqlOpenAsyncQuestion } from './journal-sql-status-async-questions'

const choices = ['Prepare a server migration', 'Use the paid plan', 'Stay on the free plan']
const ask = {
  questions: [
    { prompt: 'Where should the pilot run?', options: choices.map((label) => ({ label })) }
  ]
}
const item = { uid: 'hosting', number: 38, title: 'Hosting', status: 'needs_you' as const }
const move: BotItemNoteEntry = { ...item, event: 'status', from: 'needs_you', to: 'working' }

function row(sequence: number, body: AgentJournalRenderItem['body']): AgentJournalRenderItem {
  return { itemId: String(sequence), sequence, revision: 1, observedAt: sequence, body }
}

function chatQuestion(sequence: number, title: string, options: string[]) {
  return row(sequence, {
    kind: 'message',
    role: 'assistant',
    blocks: [
      {
        type: 'tool-call',
        name: 'request_user_input_async',
        callId: String(sequence),
        input: { questions: [{ title, options }] }
      }
    ]
  })
}

function note(sequence: number, by: 'bot' | 'owner', entries: BotItemNoteEntry[]) {
  return row(sequence, { kind: 'bot-item-note', noteId: String(sequence), by, entries })
}

function sqlQuestion(rows: AgentJournalRenderItem[]) {
  const { db } = openJournalDomainDatabase(':memory:')
  try {
    db.exec(JOURNAL_ASYNC_QUESTION_INDEXES)
    db.exec(`INSERT INTO journal_chat_state(workspace_id,session_id,epoch,last_sequence,highest_fence)
      VALUES('workspace','chat','epoch',10,1)`)
    const insert = db.prepare(`INSERT INTO journal_items(session_id,epoch,item_id,ordinal,revision,
      sequence,sequence_index,owner_fence,kind,message_role,prompt,payload_json)
      VALUES('chat','epoch',?,?,1,?,0,1,?,?,?,?)`)
    for (const entry of rows) {
      const role = entry.body.kind === 'message' ? entry.body.role : null
      insert.run(
        entry.itemId,
        entry.sequence,
        entry.sequence,
        entry.body.kind,
        role,
        Number(role === 'user'),
        JSON.stringify(entry)
      )
    }
    return readJournalSqlOpenAsyncQuestion(
      new JournalSqlStatusContext(new JournalSqlScope(db, 'chat', 'epoch')),
      0
    )
  } finally {
    db.close()
  }
}

it.each(['saved', 'current'])(
  'an owner choice closes just its chat question in %s history',
  (version) => {
    const text = botItemAskText(ask)
    const boardAsk: BotItemNoteEntry =
      version === 'saved'
        ? { ...item, event: 'commented', text }
        : botItemNoteEntry({ id: 41, kind: 'commented', data: { text, ask } }, item)!
    const answer: BotItemNoteEntry =
      version === 'saved'
        ? { ...item, event: 'commented', text: choices[0]! }
        : botItemNoteEntry(
            { id: 42, kind: 'commented', data: { text: choices[0], answers: 'e41' } },
            item
          )!
    const rows = [
      chatQuestion(1, 'Create a decision log?', ['Pilot a log', 'Keep files only']),
      chatQuestion(2, 'How should we host the remaining projects?', choices),
      note(3, 'bot', [boardAsk, { ...move, to: 'needs_you' }]),
      note(4, 'owner', [answer, move])
    ]
    const remaining = {
      itemId: '1',
      text: 'Create a decision log?',
      singlePick: true,
      options: [{ label: 'Pilot a log' }, { label: 'Keep files only' }]
    }
    expect(sqlQuestion(rows)).toEqual(remaining)
    expect(newestOpenStructuredAgentSessionAsyncQuestion(rows, [])).toEqual(remaining)
    const duplicateMenu = [chatQuestion(0, 'A different migration?', choices), ...rows]
    expect(sqlQuestion(duplicateMenu)?.itemId).toBe('2')
    expect(newestOpenStructuredAgentSessionAsyncQuestion(duplicateMenu, [])?.itemId).toBe('2')
  }
)
