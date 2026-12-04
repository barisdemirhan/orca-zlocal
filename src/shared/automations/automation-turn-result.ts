import { structuredAgentSessionTurnReply } from '../agent-session/requests/structured-agent-session-turn-reply'
import * as z from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import { readAutomationRunMessage } from './automation-run-message'
import type { AgentJournalRenderItem } from '../agent-session/journal/agent-session-journal-types'
import { readAgentJournalTurn } from '../agent-session/lifecycle/records/agent-session-turn-record'
import { createAutomationOutputSnapshotBuffer } from './automation-output-snapshot-buffer'
import { quietScheduledBotRun } from '../bots/bot-activity-run'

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

/** Only the exact root turn's final answer, after its last tool call; commentary is not a result. */
export function settledAutomationTurnResult(
  turnItem: AgentJournalRenderItem | undefined,
  opener: AgentJournalRenderItem | null | undefined,
  assistants: Iterable<AgentJournalRenderItem>
): AutomationTurnResult | undefined {
  const turn = turnItem && !turnItem.agentId ? readAgentJournalTurn(turnItem.body) : null
  if (
    !turnItem ||
    !turn ||
    turn.state === 'running' ||
    !opener ||
    opener.agentId ||
    opener.itemId !== turn.userItemId ||
    opener.body.kind !== 'message' ||
    opener.body.role !== 'user' ||
    opener.body.origin !== 'automation-run'
  ) {
    return undefined
  }
  const run = readAutomationRunMessage(opener.body.automationRun)
  if (!run) {
    return undefined
  }
  const buffer = createAutomationOutputSnapshotBuffer()
  if (run.trigger === 'scheduled' && turn.outcome === 'success') {
    const { botProse } = structuredAgentSessionTurnReply([...assistants], turnItem.itemId, {
      preserveProse: true
    })
    buffer.append(botProse)
  }

  return {
    runId: run.runId,
    turnId: turn.turnId,
    trigger: run.trigger,
    quiet: quietScheduledBotRun({
      status:
        turn.state === 'completed' && turn.outcome === 'success' ? 'completed' : 'dispatch_failed',
      trigger: run.trigger,
      outputSnapshot: buffer.snapshot()
    })
  }
}
