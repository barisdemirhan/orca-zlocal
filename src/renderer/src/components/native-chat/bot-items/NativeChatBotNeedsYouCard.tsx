import { useContext } from 'react'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { botRefKey, type BotRef } from '@/lib/bot-hosts'
import { useAgentHubOrbBotBubbleStore } from '../../agent-hub/agent-hub-orb-bot-bubble-store'
import { NativeChatPresentationContext } from '../native-chat-presentation-context'
import { Button } from '@/components/ui/button'
import { useBotForWorkspace } from '@/components/bots/bot-workspace'
import { openBotItem } from '@/components/bots/items/bot-item-open'
import { botItemQuestionLine } from '../../../../../shared/bots/bot-item-ask'
import type { NativeChatBotAskedItem } from '../../../../../shared/native-chat/transcript/bot-chat/native-chat-bot-chat-rows'
import type { BotItemAskState } from '../../../../../shared/bots/bot-item-question-answers'
import { useNativeChatVisualOwner } from '../media/visuals/native-chat-visual-owner'
import { showBotAskCard } from './native-chat-bot-ask-later'
import { botAskFocusWanted, clearBotAskFocusWanted, pullBotAsk } from './native-chat-bot-ask-pull'
import { useBotItemAskState } from './use-bot-item-ask-state'

function askTagName(state: BotItemAskState, t: Translate): string {
  switch (state) {
    case 'answered':
      return t('bots.items.chat.askState.answered', 'Answered')
    case 'replaced':
      return t('bots.items.chat.askState.replaced', 'Superseded')
    case 'past':
      return t('bots.items.chat.askState.past', 'Earlier question')
    case 'waiting':
      return t('components.native-chat.needsYou.tag', 'Needs you')
  }
}

export function NativeChatBotNeedsYouCards({
  items
}: {
  items: readonly NativeChatBotAskedItem[]
}): React.JSX.Element | null {
  const bot = useBotForWorkspace(useNativeChatVisualOwner()?.worktreeId ?? null)
  if (!bot) {
    return null
  }
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((item) => (
        <NeedsYouCard key={item.questionId ?? item.uid} bot={bot} item={item} />
      ))}
    </div>
  )
}

/** How long Answer waits for the chat's ask card to take focus before opening the item instead. */
const ANSWER_CARD_WAIT_MS = 1500

function NeedsYouCard({
  bot,
  item
}: {
  bot: BotRef
  item: NativeChatBotAskedItem
}): React.JSX.Element {
  const t = useTranslate()
  const inOrb = useContext(NativeChatPresentationContext) === 'orb'
  const sessionId = useNativeChatVisualOwner()?.sessionId
  const read = useBotItemAskState(bot, item.uid, item.questionId)
  // An older note names no ask to read; a named one gets no tag until its read says where it stands.
  const state = item.questionId === undefined ? 'waiting' : read
  const askId = item.questionId
  return (
    <div data-bot-needs-you="" className="flex items-center gap-2 py-1">
      {state ? (
        <span
          className={cn(
            'shrink-0 rounded-full px-1.5 py-px text-xs font-medium',
            state === 'waiting'
              ? 'bg-agent-question/[0.12] text-agent-question-text dark:text-agent-question'
              : 'bg-muted text-muted-foreground'
          )}
        >
          {askTagName(state, t)}
        </span>
      ) : null}
      <p
        title={item.question}
        className="min-w-0 grow truncate text-sm text-chat-foreground-strong"
      >
        {botItemQuestionLine(item.question) || item.question}
      </p>
      {state === 'waiting' && askId !== undefined && sessionId ? (
        <Button
          type="button"
          size="xs"
          className="shrink-0"
          onClick={() => {
            if (inOrb) {
              useAgentHubOrbBotBubbleStore.getState().requestAsk(`${botRefKey(bot)}:${item.uid}`)
              return
            }
            showBotAskCard(bot, item.uid)
            pullBotAsk(bot, sessionId, item.uid, askId)
            // Why: Answer must never be silent; no card took focus, so open the item where it can be answered.
            setTimeout(() => {
              if (botAskFocusWanted(bot, sessionId) === item.uid) {
                clearBotAskFocusWanted(bot, sessionId, item.uid)
                openBotItem(bot, item.uid)
              }
            }, ANSWER_CARD_WAIT_MS)
          }}
        >
          {t('bots.items.chat.answer', 'Answer')}
        </Button>
      ) : null}
      <Button
        type="button"
        size="xs"
        variant="outline"
        className="shrink-0"
        onClick={() => openBotItem(bot, item.uid, undefined, { focus: false })}
      >
        {t('components.native-chat.needsYou.open', 'Open')}
      </Button>
    </div>
  )
}
