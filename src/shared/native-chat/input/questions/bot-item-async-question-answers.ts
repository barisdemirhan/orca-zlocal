import {
  botItemIsQuickReplyText,
  botItemQuestionShape,
  type BotItemDecision,
  type BotItemQuestionShape
} from '../../../bots/bot-item-ask'
import { botItemNamedAnswers } from '../../../bots/bot-item-answer-lines'
import type { BotItemNoteView } from '../../../bots/bot-item-note'
import type { AskQuestion, AsyncQuestionContributor } from './native-chat-ask-types'

/** Older notes saved only botItemAskText's option lists. Unformatted prose is never a question. */
function legacyShape(text: string): BotItemQuestionShape {
  const decisions = text.split('\n\n').flatMap((part) => {
    const [heading, ...lines] = part.split('\n')
    if (!heading || !lines.length || !lines.every((line) => line.startsWith('   - '))) {
      return []
    }
    return [
      {
        question: heading.replace(/^\d+\. /, ''),
        replies: lines.map((line) => ({ label: line.slice(5), recommended: false }))
      }
    ]
  })
  return { body: '', decisions }
}

type SavedAsk = { id?: string; shape: BotItemQuestionShape; answered: Set<number> }

function correspondingQuestion(
  decision: BotItemDecision,
  pending: AskQuestion[]
): AskQuestion | undefined {
  const sameOptions = pending.filter(
    (question) =>
      question.options.length === decision.replies.length &&
      question.options.every((option, index) => option.label === decision.replies[index]?.label)
  )
  const exact = sameOptions.filter((question) => question.question === decision.question)
  const matches = exact.length ? exact : decision.replies.length >= 2 ? sameOptions : []
  return matches.length === 1 ? matches[0] : undefined
}

/** The item's event ID pairs owner replies with board asks. The chat tool has a separate ID. */
export class BotItemAsyncQuestionAnswers {
  private readonly asks = new Map<string, SavedAsk>()

  clear(): void {
    this.asks.clear()
  }

  apply(
    note: BotItemNoteView,
    contributors: AsyncQuestionContributor[]
  ): AsyncQuestionContributor[] {
    const resolved = new Set<AskQuestion>()
    const pending = contributors.flatMap((contributor) => contributor.questions)
    for (const entry of note.entries) {
      if (entry.event === 'status' && (entry.to === 'done' || entry.to === 'canceled')) {
        this.asks.delete(entry.uid)
      }
      if (entry.event !== 'commented' || typeof entry.text !== 'string') {
        continue
      }
      const moves = note.entries.filter((move) => move.uid === entry.uid && move.event === 'status')
      if (note.by === 'bot') {
        if (entry.ask) {
          if (this.asks.get(entry.uid)?.id !== entry.ask.id) {
            this.asks.set(entry.uid, {
              id: entry.ask.id,
              shape: botItemQuestionShape({ ask: entry.ask }),
              answered: new Set()
            })
          }
        } else if (moves.some((move) => move.event === 'status' && move.to === 'needs_you')) {
          this.asks.set(entry.uid, { shape: legacyShape(entry.text), answered: new Set() })
        }
        continue
      }
      const ask = this.asks.get(entry.uid)
      if (note.by !== 'owner' || !ask || entry.answerTo === null) {
        continue
      }
      // Old notes have no reference: require the owner's pick and the same item's handback.
      const linked = entry.answerTo !== undefined && entry.answerTo === ask.id
      if (
        !linked &&
        ((entry.answerTo && ask.id) ||
          !moves.some(
            (move) => move.event === 'status' && move.from === 'needs_you' && move.to === 'working'
          ))
      ) {
        continue
      }
      const { shape } = ask
      const named = botItemNamedAnswers(shape, entry.text)
      for (const [index, decision] of shape.decisions.entries()) {
        if (ask.answered.has(index)) {
          continue
        }
        const picked = decision.replies.some((reply) =>
          botItemIsQuickReplyText(shape, index, reply, entry.text)
        )
        if (
          !picked &&
          !(linked && (named[index] || (shape.decisions.length === 1 && entry.text.trim())))
        ) {
          continue
        }
        ask.answered.add(index)
        const question = correspondingQuestion(decision, pending)
        if (question) {
          resolved.add(question)
        }
      }
    }
    if (!resolved.size) {
      return contributors
    }
    return contributors.flatMap((contributor) => {
      const questions = contributor.questions.filter((question) => !resolved.has(question))
      return questions.length ? [{ ...contributor, questions }] : []
    })
  }
}
