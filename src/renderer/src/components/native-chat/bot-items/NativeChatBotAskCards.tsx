// The asks of this bot chat that wait on the owner, as a card above the composer: answered in place,
// in the main tab, a hub mirror or a pop-out, on the bot's own host. Later hides a card; the item note's
// Answer in the transcript brings it back.
import { useContext, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { translate } from '@/i18n/i18n'
import { useListedBotItemsNeedingOwner } from '@/lib/bot-catalog'
import { useLatestHandler } from '@/lib/use-latest-handler'
import { AgentHubBotAskView } from '../../agent-hub/AgentHubBotAskView'
import { agentHubBotAskProgress } from '../../agent-hub/agent-hub-bot-ask-progress'
import { useAgentHubBotAskSteps } from '../../agent-hub/use-agent-hub-bot-ask-steps'
import { useBotItems } from '../../bots/items/use-bot-items'
import { getRuntimeTargetHostId } from '@/runtime/rpc/targets/runtime-client-target'
import { useWorkspaceAgent } from '../../bots/bot-workspace'
import { useNativeChatTabOwnerWorktreeId } from '../pane/ownership/use-native-chat-tab-owner'
import { openBotItemInHome } from '../../bots/items/bot-item-open'
import { flashFocusedPaneRim } from '../../terminal-pane/input/focus/focused-pane-rim-flash'
import { NativeChatPresentationContext } from '../native-chat-presentation-context'
import type { Bot } from '../../../../../shared/bot-types'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type { BotItem } from '../../../../../shared/bots/bot-items'
import { hideBotAskCard, pruneHiddenBotAsks, useHiddenBotAsk } from './native-chat-bot-ask-later'
import {
  clearBotAskFocusWanted,
  useBotAskFocusWanted,
  usePulledBotAsks
} from './native-chat-bot-ask-pull'

const NO_ITEMS: readonly BotItem[] = []
const CARD_FILL =
  'bg-[color-mix(in_srgb,var(--chat-source-foreground)_var(--chat-user-mix),var(--chat-canvas))] shadow-xs'
/** After an answer the card says so for a moment, then goes. */
const ANSWERED_LINGER_MS = 1800

function askIdOf(item: BotItem): string {
  return item.waitingAsk ?? item.question?.eventId ?? ''
}

/** Whether the item's ask is this chat's: its chat, or the Home Chat's live session after a /clear. */
function askedInChat(bot: Bot, item: BotItem, sessionId: string): boolean {
  return (
    item.status === 'needs_you' &&
    item.snoozedUntil === null &&
    askIdOf(item) !== '' &&
    (item.chat.id === sessionId || (item.chat.kind === 'home' && bot.chatSessionId === sessionId))
  )
}

/** An ask the transcript's Answer pulled in shows here even when its item lives in another chat. */
function shownInChat(
  bot: Bot,
  item: BotItem,
  sessionId: string,
  pulled: ReadonlyMap<string, string>
): boolean {
  if (askedInChat(bot, item, sessionId)) {
    return true
  }
  const askId = askIdOf(item)
  return (
    item.status === 'needs_you' &&
    item.snoozedUntil === null &&
    askId !== '' &&
    pulled.get(item.uid) === askId
  )
}

/** One item's ask as a chat card, from its listed row (the block reads the rest itself). */
export function NativeChatBotAskCard({
  bot,
  item,
  onAnswered,
  takeFocus,
  onFocusTaken,
  returnFocus
}: {
  bot: Bot
  item: BotItem
  /** Called a moment after the ask was answered. */
  onAnswered?: () => void
  /** Moves keyboard focus into the card once its choices show. */
  takeFocus?: boolean
  onFocusTaken?: () => void
  /** Puts focus back in the chat's composer when the card that took it is done. */
  returnFocus?: () => void
}): React.JSX.Element | null {
  const frame = useRef<HTMLDivElement | null>(null)
  const tookFocus = useRef(false)
  const hiddenAsk = useHiddenBotAsk(bot, item.uid)
  const ask = useAgentHubBotAskSteps(bot, item)
  // Lines still open after a "Send now" keep the card; only a fully answered ask lingers and goes.
  const progress = agentHubBotAskProgress(ask)
  const answered = progress === 'answered'
  // An ask gone before its events were read has nothing to show or linger on.
  const gone = progress === 'gone'
  const focusTaken = useLatestHandler(() => onFocusTaken?.())
  const leaveCard = useLatestHandler(() => {
    const active = document.activeElement
    if (
      tookFocus.current &&
      (!active || active === document.body || frame.current?.contains(active))
    ) {
      returnFocus?.()
    }
    tookFocus.current = false
    focusTaken()
  })
  const finish = useLatestHandler(() => {
    leaveCard()
    onAnswered?.()
  })
  const phase = ask.phase
  useEffect(() => {
    if (!takeFocus || phase !== 'open') {
      return
    }
    const target = frame.current?.querySelector<HTMLElement>(
      '[data-agent-hub-bot-ask-view="open"] button:not([disabled]), [data-agent-hub-bot-ask-view="open"] input'
    )
    if (frame.current) {
      frame.current.scrollIntoView({ block: 'nearest' })
      flashFocusedPaneRim(frame.current)
    }
    if (target) {
      target.focus({ preventScroll: true })
      tookFocus.current = true
    }
    focusTaken()
  }, [takeFocus, phase, focusTaken])
  useEffect(() => {
    if (gone) {
      finish()
      return undefined
    }
    if (!answered) {
      return undefined
    }
    const timer = setTimeout(finish, ANSWERED_LINGER_MS)
    return () => clearTimeout(timer)
  }, [answered, gone, finish])
  if (gone || hiddenAsk === askIdOf(item)) {
    return null
  }
  return (
    <div
      ref={frame}
      className="relative px-3 pb-2 sm:px-4"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.stopPropagation()
          tookFocus.current = true
          hideBotAskCard(bot, item.uid, askIdOf(item))
          leaveCard()
        }
      }}
    >
      <AgentHubBotAskView
        ask={ask}
        variant="card"
        className={cn('mx-auto w-full max-w-(--chat-content-max-width) min-w-0', CARD_FILL)}
        actions={
          <>
            <Button
              type="button"
              variant="link-muted"
              size="inlineInherit"
              className="text-xs"
              onClick={() => {
                hideBotAskCard(bot, item.uid, askIdOf(item))
                leaveCard()
              }}
            >
              {translate('agentHub.bots.ask.later', 'Later')}
            </Button>
            <Button
              type="button"
              variant="link-muted"
              size="inlineInherit"
              className="text-xs"
              onClick={() => void openBotItemInHome(bot, item.uid)}
            >
              {translate('agentHub.bots.ask.openItem', 'Open #{{number}}', { number: item.number })}
            </Button>
          </>
        }
      />
    </div>
  )
}

type SeenAsk = { key: string; item: BotItem; finished: boolean }

function BotAskCardsReader({
  bot,
  sessionId,
  settled,
  onIdle,
  focusComposer
}: {
  bot: Bot
  sessionId: string
  focusComposer?: () => void
  /** No ask waits on the bot any more: once the cards are gone, stop reading. */
  settled: boolean
  onIdle: () => void
}): React.JSX.Element {
  const { read, landed } = useBotItems(bot)
  const items = read?.items ?? NO_ITEMS
  // Until a read has landed the list may be a kept older one: it proves nothing is gone.
  const ready = landed && read !== null
  const pulled = usePulledBotAsks(bot, sessionId)
  const focusWanted = useBotAskFocusWanted(bot, sessionId)
  const mine = items.filter((item) => shownInChat(bot, item, sessionId, pulled))
  // An ask stays as a card from when it is first seen until its answer has shown.
  const [seen, setSeen] = useState<readonly SeenAsk[]>([])
  const fresh = mine.filter(
    (item) => !seen.some(({ key }) => key === `${item.uid}:${askIdOf(item)}`)
  )
  if (fresh.length > 0) {
    setSeen([
      ...seen,
      ...fresh.map((item) => ({ key: `${item.uid}:${askIdOf(item)}`, item, finished: false }))
    ])
  }
  // Snoozed or moved on from elsewhere, still waiting: not this chat's card now (it returns if that ends).
  const movedOn = ({ item }: SeenAsk): boolean =>
    ready &&
    items.some(
      (listed) =>
        listed.uid === item.uid &&
        listed.status === 'needs_you' &&
        askIdOf(listed) === askIdOf(item) &&
        !shownInChat(bot, listed, sessionId, pulled)
    )
  // The bot asked again on the same item: the card reads the item live, so the older one would repeat it.
  const superseded = ({ item }: SeenAsk): boolean =>
    items.some(
      (listed) =>
        listed.uid === item.uid &&
        listed.status === 'needs_you' &&
        askIdOf(listed) !== '' &&
        askIdOf(listed) !== askIdOf(item) &&
        (ready || mine.includes(listed))
    )
  const cards = seen.filter((ask) => !ask.finished && !movedOn(ask) && !superseded(ask))
  useEffect(() => {
    if (ready) {
      pruneHiddenBotAsks(bot, new Map(items.map((item) => [item.uid, askIdOf(item)])))
    }
  }, [bot, items, ready])
  const idle = settled && cards.length === 0
  useEffect(() => {
    if (idle) {
      onIdle()
    }
  }, [idle, onIdle])
  return (
    <>
      {cards.map(({ key, item }) => (
        <NativeChatBotAskCard
          key={key}
          bot={bot}
          item={mine.find((each) => `${each.uid}:${askIdOf(each)}` === key) ?? item}
          takeFocus={focusWanted === item.uid}
          onFocusTaken={() => clearBotAskFocusWanted(bot, sessionId, item.uid)}
          returnFocus={focusComposer}
          onAnswered={() =>
            setSeen((now) => now.map((ask) => (ask.key === key ? { ...ask, finished: true } : ask)))
          }
        />
      ))}
    </>
  )
}

/** Mounted in a bot's structured chat. Reads nothing until the bot has an ask waiting somewhere, and
 *  stands aside where the Orb draws its own. */
export function NativeChatBotAskCards({
  bot: chatBot,
  pane: { tabId, sessionId, target },
  focusComposer
}: {
  /** The bot whose Chat or thread this is, when the chat is one of those. */
  bot: Bot | null
  pane: { tabId: string; sessionId: string; target: RuntimeClientTarget }
  focusComposer?: () => void
}): React.JSX.Element | null {
  // Any other chat in a bot's own home (a + new chat) is that bot's too.
  const workspaceId = useNativeChatTabOwnerWorktreeId(tabId)
  const home = useWorkspaceAgent(chatBot ? null : workspaceId, getRuntimeTargetHostId(target))
  const bot = chatBot ?? (home?.isOwnWorkspace ? home.agent : null)
  const orb = useContext(NativeChatPresentationContext) === 'orb'
  const waiting = (useListedBotItemsNeedingOwner(bot) ?? 0) > 0
  // An Answer from the transcript reads at once, before the bot's listing catches up.
  const pulling = useBotAskFocusWanted(bot, sessionId) !== null
  const [reading, setReading] = useState(false)
  if ((waiting || pulling) && !reading) {
    setReading(true)
  }
  return orb || !reading || !bot ? null : (
    <BotAskCardsReader
      bot={bot}
      sessionId={sessionId}
      focusComposer={focusComposer}
      settled={!waiting && !pulling}
      onIdle={() => setReading(false)}
    />
  )
}
