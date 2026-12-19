import * as z from 'zod'
import { FreeTextInput } from './agent-session-journal-free-text-input-schema'
import { AGENT_JOURNAL_PROMPT_INTENTS } from './agent-session-journal-types'

export const PromptOption = z.object({
  id: z.string(),
  label: z.string(),
  description: z.string().optional(),
  permissionKind: z.string().optional(),
  preview: z.string().optional(),
  intent: z.enum(AGENT_JOURNAL_PROMPT_INTENTS).optional(),
  sessionOnly: z.literal(true).optional()
})

export const Question = z.object({
  id: z.string(),
  question: z.string(),
  header: z.string().optional(),
  multiSelect: z.boolean(),
  options: z.array(PromptOption),
  freeTextQuestionId: z.string().optional(),
  freeTextInput: FreeTextInput.optional(),
  skippable: z.literal(true).optional()
})

export const Resolution = z.object({
  state: z.string().min(1),
  selectedOptionId: z.string().nullable(),
  answers: z
    .array(
      z.object({
        questionId: z.string(),
        optionIds: z.array(z.string()),
        other: z.string().optional(),
        attachments: z.array(z.string()).optional()
      })
    )
    .optional(),
  feedback: z.string().optional(),
  resolvedBy: z.string().nullable(),
  resolvedByDevice: z
    .discriminatedUnion('kind', [
      z.object({ kind: z.literal('current') }),
      z.object({ kind: z.literal('named'), name: z.string() })
    ])
    .optional(),
  resolvedAt: z.number().nullable(),
  // Open like `state`: a cause a newer host writes must not turn the row malformed.
  cancelCause: z.string().min(1).optional(),
  delivered: z.boolean().optional()
})
