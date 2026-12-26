import * as z from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'

const AutomationTurnResultSchema = lazyZodSchema(() =>
  z.object({
    runId: z.string().min(1),
    turnId: z.string().min(1),
    trigger: z.enum(['scheduled', 'manual', 'event']),
    quiet: z.boolean()
  })
)

/** Host-owned result of this exact turn's automation opener; absent on older hosts. */
export type AutomationTurnResult = z.infer<typeof AutomationTurnResultSchema>

export function readAutomationTurnResult(value: unknown): AutomationTurnResult | undefined {
  const parsed = AutomationTurnResultSchema.safeParse(value)
  return parsed.success ? parsed.data : undefined
}

export function automationTurnResultsEqual(
  a: AutomationTurnResult | undefined,
  b: AutomationTurnResult | undefined
): boolean {
  return (
    a?.runId === b?.runId &&
    a?.turnId === b?.turnId &&
    a?.trigger === b?.trigger &&
    a?.quiet === b?.quiet
  )
}
