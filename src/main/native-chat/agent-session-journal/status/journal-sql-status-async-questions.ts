import type {
  AgentJournalRenderItem,
  AgentJournalSubmission
} from '../../../../shared/agent-session/journal/agent-session-journal-types'
import {
  isStructuredAgentSessionAsyncQuestionRow,
  newestOpenStructuredAgentSessionAsyncQuestion
} from '../../../../shared/agent-session/view/structured-agent-session-async-questions'
import { projectStructuredAgentSessionMessages } from '../../../../shared/agent-session/view/structured-agent-session-message-projection'
import { isDeliveredNativeChatUserMessage } from '../../../../shared/native-chat/input/questions/native-chat-ask-answer'
import type { AgentSessionAwaitedQuestion } from '../../../../shared/agent-session/agent-session-wire'
import type { JournalSqlStatusContext } from './journal-sql-status-context'

/** Only the current unanswered window matters. With an item reply in it, replay the whole
 * window so two outstanding questions with identical options cannot be mistaken for one. */
export function readJournalSqlOpenAsyncQuestion(
  state: JournalSqlStatusContext,
  floor: number
): AgentSessionAwaitedQuestion | undefined {
  if (state.select({ kind: 'async-question-candidates', floor })[Symbol.iterator]().next().done) {
    return undefined
  }
  const newestFirst: AgentJournalRenderItem[] = []
  const submissions: AgentJournalSubmission[] = []
  let hasItemReply = false
  for (const { item } of state.select({ kind: 'async-question-history', floor })) {
    const row = state.displayed(item.itemId)
    if (!row || !isStructuredAgentSessionAsyncQuestionRow(row)) {
      continue
    }
    const body = row.body
    if (body.kind === 'message' && body.role === 'user') {
      const submission = state.inputForItem(row.itemId)
      const [message] = projectStructuredAgentSessionMessages(
        [row],
        [],
        submission ? [submission] : []
      )
      if (message && isDeliveredNativeChatUserMessage(message)) {
        break
      }
      if (submission) {
        submissions.push(submission)
      }
    }
    newestFirst.push(row)
    if (body.kind === 'bot-item-note' && body.by === 'owner') {
      hasItemReply ||= body.entries.some(
        (entry) => entry.event === 'commented' && entry.answerTo !== null
      )
    }
    if (!hasItemReply && body.kind === 'message' && body.role === 'assistant') {
      const open = newestOpenStructuredAgentSessionAsyncQuestion(
        newestFirst.toReversed(),
        submissions
      )
      if (open) {
        return open
      }
    }
  }
  return newestOpenStructuredAgentSessionAsyncQuestion(newestFirst.toReversed(), submissions)
}
