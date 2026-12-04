import type { AgentSessionPluginSurfaceUpdate } from '../../../../shared/agent-session/plugin-surfaces/agent-session-plugin-surface-wire'
import type { AgentSessionContextUsage } from '../../../../shared/agent-session/conversation-context/agent-session-context-usage'
import type { SqlAgentSessionJournal } from '../../agent-session-journal/journal-sql-store'
import type {
  AgentSessionPromptSuggestion,
  AgentSessionTurnActivity
} from '../../../../shared/agent-session/agent-session-wire'
import type { AgentJournalRenderItem } from '../../../../shared/agent-session/journal/agent-session-journal-types'

/** Who a live read is for; a source whose rows only an append reader takes skips the read without one. */
export type LiveTextReaders = {
  appends: boolean
  /** False when no reader is a shown viewer, so a reply's newest text (Claude, Codex) is not read. */
  shown?: boolean
  /** The readers as their fan-out reads them; admission needs a row for one of them. */
  groups?: readonly LiveTextReaders[]
  /** Whether every reader of a reply's row waits on its save for its append base; replies only. */
  awaitsBase?: (itemId: string) => boolean
  /** Whether any reader still takes this row's live text; absent, every one does. */
  takes?: (itemId: string) => boolean
}
export type LiveTextRead = (readers?: LiveTextReaders) => readonly AgentJournalRenderItem[]

export type StructuredAgentSessionEventTarget = {
  journal: SqlAgentSessionJournal
  fence: number
  publish: (activity?: AgentSessionTurnActivity | null) => void
  publishPromptSuggestion?: (suggestion: AgentSessionPromptSuggestion | null) => void
  publishContextUsage?: (contextUsage: AgentSessionContextUsage | null) => void
  /** Who is subscribed; `read` runs only when one of them can take what it reads. Null for nobody. */
  liveTextReaders?: () => LiveTextReaders | null
  publishLiveText?: (read: LiveTextRead) => void
  publishPluginSurfaces?: (update: AgentSessionPluginSurfaceUpdate) => void
  /** Turn rows any writer's commit left terminal on this journal. */
  observeSettledTurns?: (listener: (turnItemIds: readonly string[]) => void) => () => void
}
