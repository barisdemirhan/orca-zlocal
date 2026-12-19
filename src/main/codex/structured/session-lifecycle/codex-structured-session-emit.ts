import type { CodexStructuredVoiceAdapter } from '../../codex-structured-voice-adapter'
import type { CodexComposerPredictions } from '../turns/codex-composer-predictions'
import type { CodexJournalTranslationAdmission } from '../journal/codex-structured-journal-contracts'
import { runCodexBackgroundWorkProbes } from '../background-work/codex-background-terminals'
import { CODEX_SKILLS_CHANGED_METHOD } from '../catalog/codex-skill-list'
import * as cliFreshness from '../launch/codex-launched-cli-freshness'
import * as requestEndWait from '../turns/codex-request-end-wait'
import * as turnEnd from '../turns/codex-structured-turn-end-settlement'
import type {
  CodexSession,
  CodexStructuredSessionAdapterDeps,
  CodexStructuredSessionEvent
} from './codex-structured-session-state'

/** Journal first so observers never see an event ahead of its durable row. */
export function emitCodexStructuredSessionEvent(input: {
  session: CodexSession
  event: CodexStructuredSessionEvent
  sessions: Map<string, CodexSession>
  voice: CodexStructuredVoiceAdapter
  predictions: CodexComposerPredictions
  deps: CodexStructuredSessionAdapterDeps
}): CodexJournalTranslationAdmission {
  const { session, event, sessions, voice, predictions, deps } = input
  if (voice.handles(event)) {
    return voice.notification(session, event)
  }
  if (event.type === 'notification') {
    turnEnd.noteCodexTurnOpened(session, event.method, event.params)
    if (event.method === CODEX_SKILLS_CHANGED_METHOD) {
      session.skillReport?.refresh(true)
    }
    cliFreshness.observeCodexNotificationModelNotFound(session, event.method, event.params)
  }
  const admission = session.translator?.handle(event) ?? { accepted: true }
  if (!admission.accepted) {
    return admission
  }
  if (event.type === 'notification') {
    turnEnd.publishCodexTurnOpened(session, event, sessions)
    // Only an admitted turn end settles; a refused one settles on the retry that lands.
    turnEnd.settleCodexSendsInEndedTurn(session, event)
    // Child records observe refused frames only after a retry reaches the journal.
    session.backgroundTasks.observe(event, session.prompts.takeAbandonedCommands())
    // After the journal and the parent's republished row, never ahead of either.
    session.backgroundTasks.publishChildWork()
    runCodexBackgroundWorkProbes(sessions, event.sessionId, session, deps)
    predictions.observe(session, event)
  }
  requestEndWait.settleCodexRequestEndWaiters(session)
  deps.onEvent?.(event)
  return admission
}
