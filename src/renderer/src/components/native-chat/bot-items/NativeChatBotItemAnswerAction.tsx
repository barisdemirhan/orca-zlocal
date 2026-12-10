import { useTranslate } from '@/i18n/use-translate'
import { useBotForWorkspace } from '@/components/bots/bot-workspace'
import type { BotItemNoteItem } from '../../../../../shared/bots/bot-item-note'
import { showBotAskCard, useHiddenBotAsk } from './native-chat-bot-ask-later'
import { useChatWorktreeId } from './use-bot-item-chip-navigation'

/** Brings back the chat's ask card for a one-item line's item that needs you, once "Later" hid it. */
export function NativeChatBotItemAnswerAction({
  items
}: {
  items: readonly BotItemNoteItem[]
}): React.JSX.Element | null {
  const only = items.length === 1 && items[0]!.status === 'needs_you' ? items[0]! : null
  return only ? <AnswerAction uid={only.uid} /> : null
}

function AnswerAction({ uid }: { uid: string }): React.JSX.Element | null {
  const t = useTranslate()
  const bot = useBotForWorkspace(useChatWorktreeId())
  const hidden = useHiddenBotAsk(bot, uid)
  return bot && hidden !== undefined ? (
    <button
      type="button"
      className="shrink-0 text-xs text-chat-foreground underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      onClick={() => showBotAskCard(bot, uid)}
    >
      {t('bots.items.chat.answer', 'Answer')}
    </button>
  ) : null
}
