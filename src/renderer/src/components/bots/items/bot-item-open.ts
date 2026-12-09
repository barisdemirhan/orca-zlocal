// Opening an item from outside the panel (a chat's item chip): that bot's Items tab shows it. The ask
// names its bot (and the surface it is meant for) and is taken once, by that bot's panel on that
// surface, however often panels remount.
import { useEffect, useSyncExternalStore } from 'react'
import { botRefKey, callBotRpc, type BotRef } from '@/lib/bot-hosts'
import { readHostBots } from '@/lib/bot-catalog-snapshot'
import { RuntimeRpcCallError } from '@/runtime/rpc/calls/runtime-rpc-result'
import { openBotHomeTab } from '@/lib/bot-catalog'
import { useAppStore } from '@/store'
import { closeAgentHubCanvas } from '../../agent-hub/agent-hub-canvas-store'
import type { Bot } from '../../../../../shared/bot-types'
import type { BotItem } from '../../../../../shared/bots/bot-items'
import { botItemPanel } from '../../../../../shared/bots/bot-item-number-panel'

/** Where an ask is meant to open: a mirror window's Activity tab; the right sidebar's panel when unnamed.
 *  `ownerBotId` names the member whose item it is when a group's panel opens it. */
export type BotItemOpenRequest = {
  bot: string
  uid: string
  surface: string | undefined
  ownerBotId?: string
}

let request: BotItemOpenRequest | null = null
const listeners = new Set<() => void>()

function announce(): void {
  listeners.forEach((listener) => listener())
}

// The item last opened with `focus: false`: its pane leaves keyboard focus where it was, until Back or
// another open. Read, never consumed, so StrictMode's second mount stays quiet too.
let quietUid: string | null = null

export function isBotItemOpenQuiet(uid: string | null): boolean {
  return uid !== null && quietUid === uid
}

export function endBotItemOpenQuiet(): void {
  quietUid = null
}

export function openBotItem(
  bot: BotRef,
  uid: string,
  ownerBotId?: string,
  options: { focus?: boolean } = {}
): void {
  quietUid = options.focus === false ? uid : null
  request = { bot: botRefKey(bot), uid, surface: undefined, ownerBotId }
  useAppStore.getState().setRightSidebarTab('bot-activity')
  useAppStore.getState().setRightSidebarOpen(true)
  announce()
}

/** Asks one surface's Activity panel (not the right sidebar) to open the item. */
export function openBotItemOnSurface(bot: BotRef, uid: string, surface: string): void {
  request = { bot: botRefKey(bot), uid, surface }
  announce()
}

/** How an item link's open ended: `unreachable` when its computer didn't answer, as opposed to
 *  answering that it has no such item; `cancelled` when a newer navigation took over meanwhile. */
export type BotItemNumberOpen = 'opened' | 'missing' | 'unreachable' | 'cancelled'

/**
 * An agent's link to its tracked work (`item:<n>`): the item with that number on `home`'s computer,
 * shown in the panel botItemPanel picks. `openPage` shows a bot's page first where that panel is
 * another bot's (`always`: every time, as a link opened from outside does).
 */
export async function openBotItemNumber(
  home: { bot: BotRef; group: boolean },
  number: number,
  openPage: (bot: Bot) => boolean,
  options: { always?: Bot; signal?: AbortSignal } = {}
): Promise<BotItemNumberOpen> {
  const shown = await callBotRpc<{ item: BotItem }>(home.bot, 'bots.items.owner.show', {
    item: String(number),
    newest: true
  }).catch((error: unknown) =>
    error instanceof RuntimeRpcCallError && error.code === 'not_found' ? null : undefined
  )
  if (options.signal?.aborted) {
    return 'cancelled'
  }
  if (shown === undefined) {
    return 'unreachable'
  }
  const target = shown && botItemPanel(home, shown.item.owner.botId, readHostBots(home.bot.hostId))
  if (!shown || !target) {
    return 'missing'
  }
  const page = target.opensFirst ?? options.always
  if (page && !openPage(page)) {
    return 'missing'
  }
  openBotItem(target.panel, shown.item.uid, shown.item.owner.botId)
  return 'opened'
}

/** Whether `bot`'s panel is about to open straight into one item instead of showing its Items list. */
export function hasPendingBotItemOpenRequest(bot: BotRef): boolean {
  return request !== null && request.bot === botRefKey(bot) && !request.surface
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The ask waiting for `bot`'s panel on `surface` to take it, or null. */
export function usePendingBotItemOpenRequest(
  bot: BotRef,
  surface?: string
): BotItemOpenRequest | null {
  const pending = useSyncExternalStore(subscribe, () => request)
  return pending?.bot === botRefKey(bot) && pending.surface === surface ? pending : null
}

/** Drops `ask` when the user stayed where they were instead of going to it, so nothing opens it later. */
export function declineBotItemOpenRequest(ask: BotItemOpenRequest): void {
  if (request === ask) {
    request = null
    announce()
  }
}

/** Takes the ask for an item of `bot` meant for `surface`, once, and hands its uid to `open`. */
export function useBotItemOpenRequest(
  bot: BotRef,
  open: (uid: string, ownerBotId?: string) => void,
  surface?: string
): void {
  const pending = usePendingBotItemOpenRequest(bot, surface)
  useEffect(() => {
    if (pending && request === pending) {
      request = null
      announce()
      open(pending.uid, pending.ownerBotId)
    }
  }, [pending, open])
}

/** From outside the bot's workspace (the hub, a mirror): its Home opens first, so the panel is on screen. */
export async function openBotItemInHome(bot: Bot, uid: string): Promise<void> {
  if (await openBotHomeTab(bot)) {
    // An open canvas snaps the right sidebar back, so the panel would never show.
    closeAgentHubCanvas()
    openBotItem(bot, uid)
  }
}
