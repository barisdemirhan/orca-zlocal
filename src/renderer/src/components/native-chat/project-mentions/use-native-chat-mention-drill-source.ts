// What the `@` list opens under a row: a bot's chats, or a project's workspaces.
import { useCallback, useMemo } from 'react'
import type { NativeChatBotChatPicker } from '../native-chat-mention-chats'
import { recordNativeChatRecentMention } from '../native-chat-recent-mentions'
import { nativeChatMentionChatOptions } from '../composer/pickers/NativeChatMentionChatList'
import type { NativeChatMentionDrillSource } from '../composer/pickers/use-native-chat-mention-chat-drill'
import {
  arrangeWorkspaceRows,
  isProjectRowValue,
  mentionRowPick,
  projectRowValue,
  type MentionProject
} from './project-mention-list'

export function useNativeChatMentionDrillSource(
  picker: NativeChatBotChatPicker | undefined,
  projects: readonly MentionProject[]
): NativeChatMentionDrillSource {
  const view = picker?.view
  // A project has nothing to read from the bots' side.
  const viewBot = useCallback(
    (id: string | null) => view?.(id !== null && isProjectRowValue(id) ? null : id),
    [view]
  )
  return useMemo(() => {
    const projectOf = (id: string): MentionProject | undefined =>
      projects.find((project) => projectRowValue(project.repoId) === id)
    const shownFor = (id: string) => (picker?.shown?.botId === id ? picker.shown : null)
    return {
      offers: (id) =>
        isProjectRowValue(id)
          ? (projectOf(id)?.workspaces.length ?? 0) > 0
          : (picker?.offers(id) ?? false),
      selfId: picker?.selfId,
      view: viewBot,
      options: (id, filter) => {
        const project = projectOf(id)
        if (project) {
          const rows = arrangeWorkspaceRows(project, filter)
          return { ids: rows.values, first: rows.first }
        }
        const shown = shownFor(id)
        return {
          ids: shown ? nativeChatMentionChatOptions(shown, filter).map((chat) => chat.id) : [],
          first: 0
        }
      },
      token: (id, option) => {
        if (projectOf(id)) {
          const picked = mentionRowPick(projects, option)
          if (picked) {
            recordNativeChatRecentMention(picked.recentKey)
          }
          return picked?.token
        }
        const chats = shownFor(id)?.chats
        const chat =
          chats?.status === 'ready' ? chats.chats.find((entry) => entry.id === option) : undefined
        return chat ? picker?.token(id, chat) : undefined
      }
    }
  }, [picker, projects, viewBot])
}
