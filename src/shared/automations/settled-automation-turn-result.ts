// Apart from automation-turn-result: agent status imports that one, and must not bundle the transcript parsers.
import { structuredAgentSessionTurnReply } from '../agent-session/requests/structured-agent-session-turn-reply'
import { readAutomationRunMessage } from './automation-run-message'
import type { AgentJournalRenderItem } from '../agent-session/journal/agent-session-journal-types'
import { readAgentJournalTurn } from '../agent-session/lifecycle/records/agent-session-turn-record'
import { createAutomationOutputSnapshotBuffer } from './automation-output-snapshot-buffer'
import { quietScheduledBotRun } from '../bots/bot-activity-run'
import type { AutomationTurnResult } from './automation-turn-result'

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
