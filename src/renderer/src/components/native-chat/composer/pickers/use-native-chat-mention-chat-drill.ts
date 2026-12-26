// A row of the `@` list opened one level down (a bot's chats, a project's workspaces). Opening never
// edits the text: this holds which row is open and where, and the filter is whatever is typed after
// that point, spaces included.
import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { nativeChatSendShortcut } from '../../../../../../shared/native-chat/input/composer/native-chat-send-shortcut'

/** What a row holds one level down; `id` is the open row's. */
export type NativeChatMentionDrillSource = {
  offers: (id: string) => boolean
  /** The row Enter opens rather than picks (the chat's own bot alone). */
  selfId?: string | null
  view?: (id: string | null) => void
  /** The option ids `filter` leaves, and the one highlighted first. */
  options: (id: string, filter: string) => { ids: readonly string[]; first: number }
  /** What picking an option puts in the draft. */
  token: (id: string, option: string) => string | undefined
}

type DrillAt = {
  /** The open row; null once Esc went back to the list, which stays open over the same `@`. */
  id: string | null
  /** Back at the bots: the text typed after `at` then, which must not change for them to stay. */
  backWith?: string
  /** Where the `@` starts: a pick replaces from here to the caret. */
  from: number
  /** The caret when the chats opened; the filter is the text after it. */
  at: number
  /** The text before `at`, which must stay as it was for the chats to stay open. */
  before: string
}

export type NativeChatMentionChatDrill = {
  /** The open row and the filter typed since; null while the list shows. */
  open: { id: string; filter: string } | null
  /** Back at the bots after a filter the `@` trigger can't hold (spaces): where its `@` starts
   *  and the query the bots were found by. The bots stay open until the text changes. */
  parent: { from: number; query: string } | null
  activeIndex: number
  setActiveIndex: (index: number) => void
  /** Opens a row from the list, over the `@query` under the caret. */
  enter: (id: string) => void
  back: () => void
  pick: (option: string) => void
  /** Keys while the `@` list is open; true when the key was the list's. */
  onKey: (event: KeyboardEvent<HTMLElement>, highlightedId: string | null) => boolean
}

export function useNativeChatMentionChatDrill({
  source,
  draft,
  caret,
  mentionOpen,
  mentionQuery,
  complete
}: {
  source: NativeChatMentionDrillSource
  draft: string
  caret: number
  /** The `@` list shows (its trigger is under the caret). */
  mentionOpen: boolean
  /** The `@` query before the caret, which may hold spaces while a bot's name matches (`@eng n`). */
  mentionQuery?: string | null
  /** Replaces `from` to the caret with `token` and a space. */
  complete: (from: number, token: string) => void
}): NativeChatMentionChatDrill {
  const enterAddsLine = useAppStoreKey('settings', nativeChatSendShortcut) !== 'enter'
  const [drill, setDrill] = useState<DrillAt | null>(null)
  // The highlighted option, for the row and filter it was moved under.
  const [moved, setMoved] = useState<{ key: string; index: number } | null>(null)
  // Editing before the point the chats opened at, or leaving it, closes them.
  const typed = drill ? draft.slice(drill.at, caret) : ''
  const live =
    drill !== null &&
    caret >= drill.at &&
    draft.startsWith(drill.before) &&
    !typed.includes('\n') &&
    (drill.id !== null || typed === drill.backWith)
      ? drill
      : null
  const openId = live?.id ?? null
  const filter = openId ? typed : ''
  const open = useMemo(() => (openId ? { id: openId, filter } : null), [openId, filter])
  const parentAt = live && !openId ? live : null
  const parent = useMemo(
    () =>
      parentAt ? { from: parentAt.from, query: parentAt.before.slice(parentAt.from + 1) } : null,
    [parentAt]
  )
  // Once the text no longer holds where the chats opened, they stay closed even if it comes back.
  if (drill !== null && live === null) {
    setDrill(null)
  }
  const listKey = openId ? `${openId}\n${filter}` : ''
  const first = openId ? source.options(openId, filter).first : 0
  const activeIndex = moved?.key === listKey ? moved.index : first
  const setActiveIndex = useCallback(
    (index: number) => setMoved({ key: listKey, index }),
    [listKey]
  )
  const view = source.view
  useEffect(() => {
    view?.(openId)
  }, [view, openId])

  const enter = useCallback(
    (id: string) => {
      // Back at the list over the same `@`: the text typed after it is the filter again.
      if (parentAt) {
        setDrill({ ...parentAt, id, backWith: undefined })
        return
      }
      const query = mentionQuery ?? draft.slice(0, caret).match(/@(\S*)$/)?.[1] ?? ''
      setDrill({
        id,
        from: caret - query.length - 1,
        at: caret,
        before: draft.slice(0, caret)
      })
    },
    [caret, draft, mentionQuery, parentAt]
  )
  // The list comes back over the same `@`, whatever was typed to filter the options.
  const back = useCallback(() => {
    setDrill((current) => current && { ...current, id: null, backWith: typed })
  }, [typed])
  const pick = useCallback(
    (option: string) => {
      if (!live || !openId) {
        return
      }
      const token = source.token(openId, option)
      setDrill(null)
      if (token) {
        complete(live.from, token)
      }
    },
    [complete, live, openId, source]
  )

  const onKey = useCallback(
    (event: KeyboardEvent<HTMLElement>, highlightedId: string | null): boolean => {
      const plain = !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey
      if (!openId) {
        // Esc at the list closes it, as it closes the `@` list.
        if (parentAt && event.key === 'Escape') {
          setDrill(null)
          return false
        }
        if (!(mentionOpen || parentAt) || !highlightedId || !source.offers(highlightedId)) {
          return false
        }
        // → opens a row only with the caret at the end of the `@` text; else it moves.
        const atEnd = caret >= draft.length || /\s/.test(draft[caret] ?? '')
        const opens =
          (event.key === 'ArrowRight' && plain && atEnd) ||
          // The chat's own bot alone would be this chat's own bot: its row opens its chats.
          ((event.key === 'Enter' || event.key === 'Tab') &&
            !event.shiftKey &&
            highlightedId === source.selfId)
        if (!opens) {
          return false
        }
        event.preventDefault()
        enter(highlightedId)
        return true
      }
      const options = source.options(openId, filter).ids
      switch (event.key) {
        case 'ArrowDown':
        case 'ArrowUp':
          event.preventDefault()
          if (options.length > 0) {
            const step = event.key === 'ArrowDown' ? 1 : -1
            setActiveIndex((activeIndex + step + options.length) % options.length)
          }
          return true
        case 'Enter':
        case 'Tab': {
          if (event.shiftKey) {
            return false
          }
          const chosen = options[Math.min(activeIndex, options.length - 1)]
          if (!chosen && event.key === 'Enter' && enterAddsLine) {
            return false
          }
          // Nothing to pick (still loading, or nothing matches) is no send either.
          event.preventDefault()
          if (chosen !== undefined) {
            pick(chosen)
          }
          return true
        }
        case 'Escape':
          event.preventDefault()
          back()
          return true
        case 'ArrowLeft':
        case 'Backspace':
          if (filter !== '' || !plain) {
            return false
          }
          event.preventDefault()
          back()
          return true
        default:
          return false
      }
    },
    [
      activeIndex,
      back,
      caret,
      draft,
      enter,
      enterAddsLine,
      filter,
      mentionOpen,
      openId,
      parentAt,
      pick,
      source,
      setActiveIndex
    ]
  )

  return { open, parent, activeIndex, setActiveIndex, enter, back, pick, onKey }
}
