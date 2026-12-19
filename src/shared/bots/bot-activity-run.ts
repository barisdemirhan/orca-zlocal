import type { AgentDotState } from '../agent-dot-state'
import type { AutomationRun, AutomationRunStatus } from '../automations/history/automation-run'
import { BOT_QUIET_MARKER } from '../bot-quiet-result'

export function quietScheduledBotRun(
  run: Pick<AutomationRun, 'status' | 'outputSnapshot'> & Partial<Pick<AutomationRun, 'trigger'>>
): boolean {
  return (
    run.status === 'completed' &&
    run.trigger === 'scheduled' &&
    run.outputSnapshot?.truncated === false &&
    run.outputSnapshot.content.trim() === BOT_QUIET_MARKER
  )
}

/** Only what the row shows and opens; prompts, output and logs stay behind the run's detail. */
export type BotRunRow = {
  kind: 'run'
  key: string
  automationId: string
  automationName: string
  runId: string
  status: AutomationRunStatus
  /** The run's own chat; null for a run in a terminal. */
  sessionId: string | null
  /** Host-owned completed snapshot was only the quiet marker; older hosts omit this. */
  quiet?: boolean
  /** A finished run's own status, or the running chat's live status. */
  dot: AgentDotState | null
  at: number
}
