// The `@` menu's projects: their data, order, and the one drill shared with the bots' chats.
import { useCallback, useMemo, useState } from 'react'
import { useBotHostLabels } from '@/components/bots/use-bot-host-label'
import type { NativeChatBotChatPicker } from '../native-chat-mention-chats'
import type { NativeChatMentionToken } from '../composer/editor/native-chat-composer-input'
import { useNativeChatMentionChatDrill } from '../composer/pickers/use-native-chat-mention-chat-drill'
import { useNativeChatMentionProjects } from './native-chat-mention-projects-store'
import { orderMentionProjects } from './project-mention-list'
import { useNativeChatMentionDrillSource } from './use-native-chat-mention-drill-source'

export function useNativeChatProjectMentions({
  enabled,
  picker,
  draft,
  caret,
  typedQuery,
  recent,
  completeMention,
  ...chat
}: {
  /** Off in a group room, which names only its members. */
  enabled: boolean
  picker: NativeChatBotChatPicker | undefined
  draft: string
  caret: number
  typedQuery: string | null
  recent: readonly string[]
  completeMention: (path: string, token?: NativeChatMentionToken, from?: number) => void
  terminalTabId: string
  structuredWorktreeId: string | undefined
}) {
  // A filter with spaces closes the `@` trigger while a row stays open, which still needs its data.
  const [drillHeld, setDrillHeld] = useState(false)
  const data = useNativeChatMentionProjects(enabled && (typedQuery !== null || drillHeld), chat)
  const source = useNativeChatMentionDrillSource(picker, data.projects)
  const complete = useCallback(
    (from: number, token: string) => completeMention('', token, from),
    [completeMention]
  )
  const drill = useNativeChatMentionChatDrill({
    source,
    draft,
    caret,
    mentionOpen: typedQuery !== null,
    mentionQuery: typedQuery,
    complete
  })
  const held = drill.open !== null || drill.parent !== null
  if (held !== drillHeld) {
    setDrillHeld(held)
  }
  const projects = useMemo(
    () => orderMentionProjects(data.projects, data.chatRepoId, recent),
    [data, recent]
  )
  const hostLabels = useBotHostLabels(projects.map((project) => project.hostId))
  return { projects, chatRepoId: data.chatRepoId, hostLabels, source, drill }
}
