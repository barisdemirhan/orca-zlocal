import { createContext } from 'react'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { NativeChatMentionChatDrill } from '../composer/pickers/use-native-chat-mention-chat-drill'
import type { MentionProject, MentionRows } from './project-mention-list'

export type NativeChatProjectMentions = {
  /** Every project `@` can name, in the order it lists them. */
  projects: readonly MentionProject[]
  chatRepoId: string | null
  /** Hosts with no label (this computer) are absent. */
  hostLabels: ReadonlyMap<ExecutionHostId, string>
  rows: MentionRows
  drill: NativeChatMentionChatDrill
}

/** Null where `@` names no projects (a group room, or none added). */
export const NativeChatProjectMentionsContext = createContext<NativeChatProjectMentions | null>(
  null
)
