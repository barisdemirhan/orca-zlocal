import { useSyncExternalStore } from 'react'
import { botRefKey, type BotRef } from '@/lib/bot-hosts'

// An ask the transcript's Answer pulled into this chat's card slot although its item lives in another
// chat; the pull holds for that ask only. Kept in memory, per chat.
const pulled = new Map<string, ReadonlyMap<string, string>>()
const NONE: ReadonlyMap<string, string> = new Map()
// The card to move keyboard focus into once it shows, one per chat.
const focusWanted = new Map<string, string>()
const listeners = new Set<() => void>()

function chatKey(bot: BotRef, sessionId: string): string {
  return `${botRefKey(bot)}\0${sessionId}`
}

function announce(): void {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function pullBotAsk(bot: BotRef, sessionId: string, uid: string, askId: string): void {
  const key = chatKey(bot, sessionId)
  const now = pulled.get(key) ?? NONE
  if (now.get(uid) !== askId) {
    pulled.set(key, new Map(now).set(uid, askId))
  }
  focusWanted.set(key, uid)
  announce()
}

/** Item uid to the ask pulled into this chat. */
export function usePulledBotAsks(bot: BotRef, sessionId: string): ReadonlyMap<string, string> {
  const read = (): ReadonlyMap<string, string> => pulled.get(chatKey(bot, sessionId)) ?? NONE
  return useSyncExternalStore(subscribe, read, read)
}

export function botAskFocusWanted(bot: BotRef, sessionId: string): string | null {
  return focusWanted.get(chatKey(bot, sessionId)) ?? null
}

/** The item whose card should take keyboard focus as soon as it shows, if any. */
export function useBotAskFocusWanted(bot: BotRef | null, sessionId: string): string | null {
  const key = bot ? chatKey(bot, sessionId) : null
  return useSyncExternalStore(subscribe, () => (key ? (focusWanted.get(key) ?? null) : null))
}

export function clearBotAskFocusWanted(bot: BotRef, sessionId: string, uid: string): void {
  const key = chatKey(bot, sessionId)
  if (focusWanted.get(key) === uid) {
    focusWanted.delete(key)
    announce()
  }
}
