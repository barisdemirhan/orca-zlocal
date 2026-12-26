import { noteStructuredAgentSessionCompacted } from '../host/structured-agent-session-compacted-context'
import type { AttachedJournal } from './structured-agent-session-attach'
import type { AttachedOwner } from './structured-agent-session-attach-flow'
import type { StructuredAgentSessionAttachContext } from './structured-agent-session-attach-context'
import type { StructuredAgentSessionEventTarget } from '../journal-ingress/structured-agent-session-event-sink'

/** Where an attached child's events land: this session's journal, subscribers and live readers. */
export function structuredAgentSessionAttachEventTarget(
  context: StructuredAgentSessionAttachContext,
  sessionId: string,
  attached: AttachedJournal,
  fence: number,
  owner: AttachedOwner
): StructuredAgentSessionEventTarget {
  return {
    journal: attached.journal,
    fence,
    publish: (activity, options) =>
      context.subscribers.publish(sessionId, attached.journal, activity, options),
    publishPromptSuggestion: (suggestion) =>
      context.subscribers.promptSuggestions.publish(sessionId, suggestion),
    ...context.subscribers.pluginSurfaces.sinkPublisher(sessionId, owner === 'acquired'),
    publishContextUsage: (usage) => context.subscribers.contextUsage.publish(sessionId, usage),
    liveTextReaders: () => context.subscribers.liveTextReaders(sessionId),
    publishLiveText: (read) => {
      if (context.sessions.get(sessionId)?.journal === attached.journal) {
        context.subscribers.publishLiveText(sessionId, attached.journal, fence, read)
      }
    },
    observeSettledTurns: (listener) =>
      context.sessions.observeSettledTurns(sessionId, attached.journal, listener),
    onCompacted: () => {
      void noteStructuredAgentSessionCompacted(context.deps, sessionId, fence)
    }
  }
}
