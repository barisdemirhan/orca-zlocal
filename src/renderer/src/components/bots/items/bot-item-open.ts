// Opening an item from outside the panel (a chat's item chip): that bot's Items tab shows it. The ask
// names its bot (and the surface it is meant for) and is taken once, by that bot's panel on that
// surface, however often panels remount.
import { useEffect, useSyncExternalStore } from 'react'
import { botRefKey, callBotRpc, type BotRef } from '@/lib/bot-hosts'
import { runBotThreadOpen } from '@/lib/agent-session/open/bot-thread-open-lifecycle'
import { withBotThreadOpenNavigation } from '@/lib/agent-session/open/bot-thread-open-navigation'
import { readHostBots } from '@/lib/bot-catalog-snapshot'
import { routeBotOpen, runFromOwnerRouting } from '@/lib/workspace/ownership/route-bot-open'
import { RuntimeRpcCallError } from '@/runtime/rpc/calls/runtime-rpc-result'
import { openBotHome, openBotHomeTab, refreshBotHost } from '@/lib/bot-catalog'
import { useAppStore } from '@/store'
import { closeAgentHubCanvas } from '../../agent-hub/agent-hub-canvas-store'
import type { Bot } from '../../../../../shared/bot-types'
import type { BotGroup } from '../../../../../shared/bots/bot-group'
import { botItemPanel } from '../../../../../shared/bots/bot-item-number-panel'
import { openBotSession } from '../bot-session-open'
import { botItemChatTarget } from './bot-item-chat-target'
import { createListenerSet } from '../../../../../shared/collections/listener-set'
import type { BotItem } from '../../../../../shared/bots/bot-items'
import type { BotItemShow } from './use-bot-items'
import { seedBotItemView } from './use-bot-item-view'

/** Where an ask is meant to open: a mirror window's Activity tab; the right sidebar's panel when unnamed.
 *  `ownerBotId` names the member whose item it is when a group's panel opens it. */
export type BotItemOpenRequest = {
  bot: string
  uid: string
  surface: string | undefined
  ownerBotId?: string
}

let request: BotItemOpenRequest | null = null
const listeners = createListenerSet()

export function openBotItem(bot: BotRef, uid: string, ownerBotId?: string): void {
  const targetBot = readHostBots(bot.hostId).find((entry) => entry.id === bot.id)
  if (targetBot && routeBotOpen(targetBot, { kind: 'item', uid })) {
    return
  }
  request = { bot: botRefKey(bot), uid, surface: undefined, ownerBotId }
  useAppStore.getState().setRightSidebarTab('bot-activity')
  useAppStore.getState().setRightSidebarOpen(true)
  listeners.notify()
}

/** Asks one surface's Activity panel (not the right sidebar) to open the item. */
export function openBotItemOnSurface(bot: BotRef, uid: string, surface: string): void {
  request = { bot: botRefKey(bot), uid, surface }
  listeners.notify()
}

/** How an item link's open ended: `unreachable` when its computer didn't answer, as opposed to
 *  answering that it has no such item; `cancelled` when a newer navigation took over meanwhile. */
export type BotItemNumberOpen = 'opened' | 'missing' | 'unreachable' | 'cancelled'

/** The chat an item link is in: a bot's, or a group's room. */
export type BotItemLinkHome = { bot: BotRef; group: false } | { bot: BotGroup; group: true }

/**
 * An agent's link to its tracked work (`item:<n>`): the item with that number on `home`'s computer,
 * shown in the panel botItemPanel picks. `openPage` shows a bot's page first where that panel is
 * another bot's (`always`: every time, as a link opened from outside does).
 */
export async function openBotItemNumber(
  home: BotItemLinkHome,
  number: number,
  openPage: (bot: Bot) => boolean,
  options: { always?: Bot; signal?: AbortSignal; fromOwnerRouting?: boolean } = {}
): Promise<BotItemNumberOpen> {
  if (!options.fromOwnerRouting && !home.group) {
    const homeBot = readHostBots(home.bot.hostId).find((entry) => entry.id === home.bot.id)
    if (homeBot && routeBotOpen(homeBot, { kind: 'itemNumber', number })) {
      return 'opened'
    }
  }
  const shown = await callBotRpc<BotItemShow>(home.bot, 'bots.items.owner.show', {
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
  if (!shown) {
    return 'missing'
  }
  const ownerId = shown.item.owner.botId
  const place = {
    bot: home.bot,
    memberIds: home.group ? home.bot.members.map((member) => member.botId) : null
  }
  const pickPanel = () => botItemPanel(place, ownerId, readHostBots(home.bot.hostId))
  let target = pickPanel()
  if (!target) {
    await refreshBotHost(home.bot.hostId)
    if (options.signal?.aborted) {
      return 'cancelled'
    }
    target = pickPanel()
  }
  if (!target) {
    return 'missing'
  }
  const isSameHomeBot = target.panel.hostId === home.bot.hostId && target.panel.id === home.bot.id
  const targetBot = readHostBots(target.panel.hostId).find((entry) => entry.id === target.panel.id)
  if (
    !(options.fromOwnerRouting && isSameHomeBot) &&
    targetBot &&
    routeBotOpen(targetBot, { kind: 'item', uid: shown.item.uid })
  ) {
    return 'opened'
  }
  const openLocally = (): BotItemNumberOpen => {
    const page = target.opensFirst ?? options.always
    if (page && !openPage(page)) {
      return 'missing'
    }
    seedBotItemView({ hostId: home.bot.hostId, id: ownerId }, shown)
    openBotItem(target.panel, shown.item.uid, ownerId)
    return 'opened'
  }
  return options.fromOwnerRouting && isSameHomeBot
    ? runFromOwnerRouting(openLocally)
    : openLocally()
}

/** An item link's open: a newer click or navigation cancels it, so a late read can't pull focus
 *  back. `openPage` shows a bot's page as the link's own navigation, which doesn't cancel it. */
export function runBotItemLinkOpen(
  key: readonly (string | number)[],
  open: (signal: AbortSignal, openPage: (bot: Bot) => boolean) => Promise<void>,
  options?: { supersede?: boolean }
): Promise<void> {
  return runBotThreadOpen(
    JSON.stringify(key),
    (signal) =>
      withBotThreadOpenNavigation(signal, (navigate) =>
        open(signal, (bot) => navigate(() => openBotHome(bot)))
      ),
    options
  )
}

/** Whether `bot`'s panel is about to open straight into one item instead of showing its Items list. */
export function hasPendingBotItemOpenRequest(bot: BotRef): boolean {
  return request !== null && request.bot === botRefKey(bot) && !request.surface
}

/** The ask waiting for `bot`'s panel on `surface` to take it, or null. */
export function usePendingBotItemOpenRequest(
  bot: BotRef,
  surface?: string
): BotItemOpenRequest | null {
  const pending = useSyncExternalStore(listeners.subscribe, () => request)
  return pending?.bot === botRefKey(bot) && pending.surface === surface ? pending : null
}

/** Drops `ask` when the user stayed where they were instead of going to it, so nothing opens it later. */
export function declineBotItemOpenRequest(ask: BotItemOpenRequest): void {
  if (request === ask) {
    request = null
    listeners.notify()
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
      listeners.notify()
      open(pending.uid, pending.ownerBotId)
    }
  }, [pending, open])
}

/** From outside the bot's workspace (the hub, a mirror): its Home opens first, so the panel is on screen. */
export async function openBotItemInHome(
  bot: Bot,
  uid: string,
  chat?: BotItem['chat']
): Promise<void> {
  if (await openBotHomeTab(bot)) {
    // An open canvas snaps the right sidebar back, so the panel would never show.
    closeAgentHubCanvas()
    // From the hub the item's conversation is what the user wants beside its panel.
    const sessionId = chat ? botItemChatTarget(bot, { chat }).sessionId : null
    if (sessionId) {
      openBotSession(bot, sessionId)
    }
    openBotItem(bot, uid)
  }
}
