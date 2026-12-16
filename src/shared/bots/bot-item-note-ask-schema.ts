// The ask a journal note row keeps. Its own module so the daemon's journal schemas don't pull
// bot-item-ask into the chunk the Zod-free workers share; the item write already checked the ask.
import * as z from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'

export const BotItemNoteAskSchema = lazyZodSchema(() =>
  z.object({
    id: z.string().min(1),
    questions: z
      .array(
        z.object({
          prompt: z.string(),
          options: z.array(z.object({ label: z.string(), detail: z.string().optional() })),
          recommended: z.number().int().min(0).optional(),
          multi: z.boolean().optional()
        })
      )
      .min(1)
  })
)
