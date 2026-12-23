import type { CodexStructuredSessionEvent } from '../../../codex/structured/session-lifecycle/codex-structured-session-state'
import type { StructuredAgentAdapterContext } from './structured-agent-runtime-registration-types'

/** Voice events go to the host's voice feed; every exit, expected or not, ends that child's record. */
export function deliverCodexSessionEvent(
  context: Pick<StructuredAgentAdapterContext, 'host' | 'deliverLifecycle'>,
  event: CodexStructuredSessionEvent
): void {
  if (event.type === 'voice') {
    context.host()?.mutations.voice.publish(event)
    return
  }
  if (event.type === 'options-reported' || (event.type === 'ended' && 'cause' in event)) {
    context.deliverLifecycle(event)
  }
}
