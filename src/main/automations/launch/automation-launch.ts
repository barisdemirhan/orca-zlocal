import type {
  Automation,
  AutomationBotResultsTo
} from '../../../shared/automations/automation-definition'
import type {
  AutomationDispatchResult,
  AutomationRun,
  AutomationRunOutputSnapshot,
  AutomationRunSetupSkippedReason
} from '../../../shared/automations/history/automation-run'
import type { AutomationBotRunTarget } from '../bot-run-target'
import type { AutomationRepoRunTarget } from '../ownership/run-target-resolution'
import type { AutomationLaunchGate } from './automation-launch-gate'
import type { AutomationRunFailureCodeFields } from '../../../shared/automations/history/automation-run-failure-copy'

/** An event run meant for its thread that got none: no thread on the event, or an older cloud. */
export function missedItsThread(
  automation: Pick<Automation, 'bot'>,
  run: Pick<AutomationRun, 'trigger'>,
  resultsTo: AutomationBotResultsTo
): boolean {
  return resultsTo === 'none' && automation.bot?.resultsTo === 'thread' && run.trigger === 'event'
}

export type AutomationLaunch = {
  sessionKind?: 'terminal' | 'chat'
  chatSessionId?: string | null
  workspaceId: string
  workspaceDisplayName?: string | null
  terminalSessionId: string | null
  terminalPaneKey?: string | null
  terminalPtyId?: string | null
  /** Settles once a newly opened terminal's prompt is handed over, or with why it was not; never rejects. */
  delivery?: Promise<{ error: string | null }>
  setupSkippedReason?: AutomationRunSetupSkippedReason
  setupSkippedContent?: AutomationDispatchResult['setupSkippedContent']
  completion?: Promise<
    {
      status: 'completed' | 'dispatch_failed'
      outputSnapshot?: AutomationRunOutputSnapshot | null
      error?: string | null
      notStarted?: true
      retryableStartFailure?: true
    } & AutomationRunFailureCodeFields
  >
}

/** Launches a run in main. */
export type AutomationMainLauncher<Target> = ((request: {
  automation: Automation
  run: AutomationRun
  target: Target
  /** Ask it right before starting an agent, sending its prompt or delivering results: a run that
   *  already failed (a launch step timed out) must not act late. */
  gate: AutomationLaunchGate
}) => Promise<AutomationLaunch>) & {
  /** Preload lazy launch modules before the final synchronous admission check. */
  prepare?: () => Promise<void>
}

export type AutomationLauncher = AutomationMainLauncher<AutomationRepoRunTarget>

/** Bot runs always launch in main: the bot's session needs no window. */
export type AutomationBotLauncher = AutomationMainLauncher<AutomationBotRunTarget>

/** Main's terminal launcher; `available` is false while no window graph can hold run terminals. */
export type AutomationTerminalLauncher = {
  launch: AutomationLauncher
  available(): boolean
}

export class AutomationRunLaunchError extends Error {
  constructor(
    message: string,
    readonly target?: AutomationLaunch
  ) {
    super(message)
  }
}

export { createAutomationOutputSnapshotBuffer } from '../../../shared/automations/automation-output-snapshot-buffer'

/** Transient pre-start failure (e.g. unreachable kept relay) that a one-time wait may retry with backoff. */
export class AutomationRetryableStartError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AutomationRetryableStartError'
  }
}
