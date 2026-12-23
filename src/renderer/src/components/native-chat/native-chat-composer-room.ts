import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ContextType,
  type KeyboardEvent
} from 'react'
import { nativeChatRoomNameMatches } from '../../../../shared/native-chat/input/native-chat-room-mentions'
import {
  nativeChatMentionValue,
  type NativeChatComposerRoom
} from './composer/native-chat-composer-types'
import type { NativeChatComposerNotice } from './composer/controls/native-chat-composer-notice'
import { useBotChatPillChecks } from './native-chat-mention-chats'
import { useNativeChatBotPillHold } from './use-native-chat-bot-pill-hold'
import { useMentionProjectNames } from './project-mentions/native-chat-mention-projects-store'
import type { NativeChatProjectMentions } from './project-mentions/native-chat-project-mentions-context'
import {
  NO_MENTION_ROWS,
  arrangeMentionRows,
  isMentionRowValue,
  isProjectRowValue,
  mentionRowPick
} from './project-mentions/project-mention-list'
import { useNativeChatProjectMentions } from './project-mentions/use-native-chat-project-mentions'
import type { ComposerAutocomplete } from '../../../../shared/native-chat/input/composer/native-chat-composer-autocomplete'
// The composer pane provides the room it reads here.
export { NativeChatRoomContext } from './native-chat-room-context'
import {
  type NativeChatRoomContext,
  NativeChatBotChatPickerContext,
  NativeChatBotChatRoomContext
} from './native-chat-room-context'
import {
  recordNativeChatRecentMention,
  useNativeChatRecentMentions
} from './native-chat-recent-mentions'
import {
  useNativeChatMentionFiles,
  type NativeChatMentionFiles
} from './composer/pickers/use-native-chat-mention-files'
import type { NativeChatMentionToken } from './composer/editor/native-chat-composer-input'

const memberOf = (room: NativeChatComposerRoom | undefined, value: string) =>
  room?.mentions.find((mention) => nativeChatMentionValue(mention) === value)

const NO_MATCHES: NativeChatMentionFiles = { files: [], loading: false, failed: false }
const NO_NOTICES: readonly NativeChatComposerNotice[] = []

/** While a pickable member's or a project's name matches, an `@` query may hold spaces (`@eng n`). */
export function useNativeChatMentionNameMatches(
  ownRoom: NativeChatComposerRoom | undefined
): ((query: string) => boolean) | undefined {
  const botChatRoom = useContext(NativeChatBotChatRoomContext)
  const mentions = (ownRoom ?? botChatRoom)?.mentions
  const projects = useMentionProjectNames(!ownRoom)
  return useMemo(() => {
    const named = [...(mentions ?? []), ...projects.map((name) => ({ name }))]
    return named.length > 0 ? (query: string) => nativeChatRoomNameMatches(named, query) : undefined
  }, [mentions, projects])
}

/** `@` names workspace files, or in a room its members (the owner's bots and projects above the files
 *  in any other chat), in the file menu's shape so keys are shared; a bot's row opens its chats and a
 *  project's row its workspaces one level down. */
export function useNativeChatComposerMentions(
  ownRoom: NativeChatComposerRoom | undefined,
  draft: string,
  picker: {
    autocomplete: ComposerAutocomplete
    completeMention: (path: string, token?: NativeChatMentionToken, from?: number) => void
  },
  {
    caret: caretAt,
    notices = NO_NOTICES,
    ...files
  }: {
    terminalTabId: string
    structuredWorktreeId: string | undefined
    caret?: number
    /** The composer's own notices; a picked chat that can't go adds its own. */
    notices?: readonly NativeChatComposerNotice[]
  }
) {
  const caret = caretAt ?? draft.length
  const { completeMention } = picker
  const typedQuery =
    picker.autocomplete.mode === 'mention' ? (picker.autocomplete.query ?? null) : null
  // Other chats list the owner's bots (a bot's own chat, its other bots); a group room brings its own members.
  const botChatRoom = useContext(NativeChatBotChatRoomContext)
  const chatPicker = useContext(NativeChatBotChatPickerContext)
  const room = ownRoom ?? botChatRoom
  // A group room keeps its own `@name` recipients: its members' chats are never offered there.
  const drillPicker = ownRoom ? undefined : chatPicker
  const recent = useNativeChatRecentMentions()
  const { projects, chatRepoId, hostLabels, source, drill } = useNativeChatProjectMentions({
    enabled: !ownRoom,
    picker: drillPicker,
    draft,
    caret,
    typedQuery,
    recent,
    completeMention,
    terminalTabId: files.terminalTabId,
    structuredWorktreeId: files.structuredWorktreeId
  })
  // Back from a bot's chats, the bots show for the `@query` they were found by.
  const query = drill.parent?.query ?? typedQuery
  const opened = query !== null && !ownRoom ? botChatRoom?.opened : undefined
  useEffect(() => {
    opened?.()
  }, [opened])
  // A query with a space names a bot or a project; file names never hold one.
  const fileQuery = query !== null && /\s/.test(query) ? null : query
  const workspaceFiles = useNativeChatMentionFiles({
    ...files,
    query: room && !room.withFiles ? null : fileQuery
  })
  const rows = useMemo(
    () =>
      (room || projects.length > 0) && query !== null
        ? arrangeMentionRows(room?.mentions ?? [], projects, query, recent)
        : null,
    [room, projects, query, recent]
  )
  const pickable = useMemo(
    () => (rows ? [...rows.recent, ...rows.bots, ...rows.projects] : []),
    [rows]
  )
  const mentionFiles = useMemo<NativeChatMentionFiles>(() => {
    if (!room && pickable.length === 0) {
      return workspaceFiles
    }
    if (room && !room.withFiles) {
      return query === null ? NO_MATCHES : { files: pickable, loading: false, failed: false }
    }
    return fileQuery === null
      ? { files: pickable, loading: false, failed: false }
      : { ...workspaceFiles, files: [...pickable, ...workspaceFiles.files] }
  }, [room, query, fileQuery, pickable, workspaceFiles])
  const botIdOf = useCallback((value: string) => memberOf(room, value)?.id ?? null, [room])
  const chooseMention = useCallback(
    (value: string) => {
      if (isMentionRowValue(value)) {
        const picked = mentionRowPick(projects, value)
        if (picked) {
          recordNativeChatRecentMention(picked.recentKey)
          if (drill.parent) {
            completeMention(value, picked.token, drill.parent.from)
          } else {
            completeMention(value, picked.token)
          }
        }
        return
      }
      const id = botIdOf(value)
      // The chat's own bot alone is this chat's bot: its row opens its other chats instead.
      if (id !== null && drillPicker && id === drillPicker.selfId) {
        drill.enter(id)
        return
      }
      const token = ownRoom ? undefined : botChatRoom?.token?.(value)
      const member = memberOf(room, value)
      if (member) {
        // Keyed the way the ranking reads it, so a member with a key but no recentKey still leads.
        recordNativeChatRecentMention(member.recentKey ?? member.name)
      }
      // Back from a bot's chats, the pick replaces the `@` and the filter typed after it.
      const picked = member ? (token ?? `@${member.name}`) : undefined
      if (drill.parent) {
        completeMention(value, picked, drill.parent.from)
      } else {
        completeMention(value, picked)
      }
    },
    [botIdOf, drillPicker, drill, completeMention, room, ownRoom, botChatRoom, projects]
  )

  const chosen = useBotChatPillChecks(draft, chatPicker)
  // Keep the toolbar stable while the audience label stays the same.
  const replies = room?.replies
  const label = useMemo(() => replies?.label(draft), [replies, draft])
  const replyControl = useMemo(
    () => (label === undefined ? null : replies?.render(label)),
    [replies, label]
  )
  const chats = useMemo(
    () => (drillPicker ? { picker: drillPicker, drill } : undefined),
    [drillPicker, drill]
  )
  const roomContext = useMemo<ContextType<typeof NativeChatRoomContext>>(
    () =>
      room
        ? {
            replies: replyControl,
            mentions: room.mentions,
            withFiles: room.withFiles === true,
            holdsContextUsage: room.holdsContextUsage,
            unavailable: rows?.unavailable ?? [],
            matches: rows?.matches,
            recentCount: rows?.recent.length ?? 0,
            query: query ?? '',
            ...(chats ? { chats } : {})
          }
        : null,
    [room, replyControl, rows, query, chats]
  )
  const projectContext = useMemo<NativeChatProjectMentions | null>(
    () =>
      // An open row outlives the `@` query once its filter holds a space.
      (rows || drill.open) && projects.length > 0
        ? { projects, chatRepoId, hostLabels, rows: rows ?? NO_MENTION_ROWS, drill }
        : null,
    [rows, projects, chatRepoId, hostLabels, drill]
  )

  const handleKey = useCallback(
    (event: KeyboardEvent<HTMLElement>, activeSuggestion: number): boolean => {
      // Alt+↓ opens the chat list of the bot pill beside the caret.
      if (event.key === 'ArrowDown' && event.altKey && !event.metaKey && !event.ctrlKey) {
        const index = chosen.pills.findIndex(
          (entry) => entry.start <= caret && caret <= entry.end + 1
        )
        const pill = chosen.pills[index]
        if (pill && chatPicker && (pill.chatId || chatPicker.offers(pill.id))) {
          event.preventDefault()
          chosen.chooser.open(index)
          return true
        }
        return false
      }
      const files = mentionFiles.files
      const value =
        query !== null && files.length > 0
          ? (files[Math.min(activeSuggestion, files.length - 1)] ?? '')
          : ''
      const highlighted = isProjectRowValue(value) ? value : botIdOf(value)
      return drill.onKey(event, highlighted)
    },
    [botIdOf, caret, chatPicker, chosen, drill, mentionFiles.files, query]
  )

  const { notice, sendHeldReason } = useNativeChatBotPillHold(chosen)

  const drilled = drill.open !== null
  const parentFrom = drill.parent?.from ?? null
  // A bot's chats, and the bots after going back from them, keep the `@` list open while the text
  // after the `@` has spaces its trigger can't hold.
  const autocomplete = useMemo<ComposerAutocomplete>(
    () =>
      (drilled || parentFrom !== null) && picker.autocomplete.mode !== 'mention'
        ? { mode: 'mention', query: query ?? '', triggerKey: `@:${parentFrom ?? 'chats'}` }
        : picker.autocomplete,
    [drilled, parentFrom, picker.autocomplete, query]
  )
  // While a row is open, the focused editor names its highlighted option, not a row behind it.
  const openIds = useMemo(
    () => (drill.open ? source.options(drill.open.id, drill.open.filter).ids : null),
    [drill.open, source]
  )
  const listed = useMemo<NativeChatMentionFiles>(
    () => (drilled ? { files: openIds ?? [], loading: false, failed: false } : mentionFiles),
    [drilled, openIds, mentionFiles]
  )
  const allNotices = useMemo(() => (notice ? [...notices, notice] : notices), [notices, notice])

  return {
    autocomplete,
    notices: allNotices,
    /** The `@` list's options: a bot's chats while they show (by id), else bots and files. */
    listed,
    /** The highlighted option among `listed` while a bot's chats show; else the composer's own. */
    activeIndex: drilled ? drill.activeIndex : null,
    mentionFiles,
    chooseMention,
    roomContext,
    projectContext,
    hint: room?.placeholder,
    handleKey,
    /** A picked chat Send can't carry yet: still being checked, or unavailable. */
    sendHeld: chosen.held !== null,
    /** Hover reason when a picked bot chat holds Send. */
    sendHeldReason,
    sendHold: { mentionHold: chosen.held !== null, mentionHoldReason: sendHeldReason },
    submitHold: { held: chosen.held !== null, heldReason: sendHeldReason },
    chooser: chosen.chooser
  }
}
