// The card a bot shows with `orca bot chats delete`: a chat it wants gone. Nothing is deleted until the owner
// presses Delete; Keep tells the bot no.
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { useCardBot } from '@/lib/bot-catalog'
import { BotAvatar } from '../bots/avatars/BotAvatar'
import { botErrorMessage } from '../bots/bot-presentation'
import type { BotChatDeleteOffer } from '../../../../shared/bots/chat-manage/bot-chat-delete-offer'
import {
  NativeChatCardActions,
  NativeChatCardFrame,
  NativeChatCardStatus
} from './NativeChatCardFrame'
import { callOfferAnswer, useNativeChatOffer } from './NativeChatOfferActions'

export function NativeChatChatDeleteOfferCard({
  offer,
  messageId,
  fallback
}: {
  offer: BotChatDeleteOffer
  messageId: string
  fallback: string
}): React.JSX.Element {
  const t = useTranslate()
  const { bot, ref } = useCardBot(offer.botId)
  const answering = useNativeChatOffer(offer.botId, messageId)
  if (!bot) {
    return <p className="text-sm text-chat-foreground-faint">{fallback}</p>
  }
  const deleted = answering.sent !== null
  const del = (): void =>
    answering.answer(
      () =>
        callOfferAnswer(ref, 'bots.chats.deleteConfirmed', {
          botId: offer.botId,
          chatId: offer.chatId
        }).catch((error: unknown) => {
          toast.error(botErrorMessage(error))
          return false
        }),
      [offer.chatId]
    )
  const state = deleted
    ? t('components.native-chat.chatDeleteOffer.deleted', 'Deleted')
    : answering.dismissed
      ? t('components.native-chat.chatDeleteOffer.kept', 'Kept')
      : null
  return (
    <NativeChatCardFrame
      avatar={<BotAvatar bot={bot} className="mt-0.5 size-8 rounded-lg" />}
      heading={t('components.native-chat.chatDeleteOffer.heading', 'Delete chat')}
      status={state ? <NativeChatCardStatus tone="muted">{state}</NativeChatCardStatus> : null}
      title={offer.title || t('components.native-chat.chatDeleteOffer.untitled', 'New chat')}
      footer={
        state ? undefined : (
          <NativeChatCardActions stretchOnNarrow={false}>
            <Button type="button" variant="outline" size="sm" onClick={answering.dismiss}>
              {t('components.native-chat.chatDeleteOffer.keep', 'Keep')}
            </Button>
            <Button type="button" variant="destructive" size="sm" onClick={del}>
              <Trash2 aria-hidden />
              {t('components.native-chat.chatDeleteOffer.delete', 'Delete')}
            </Button>
          </NativeChatCardActions>
        )
      }
    >
      <p className="min-w-0 text-xs text-muted-foreground [overflow-wrap:anywhere]">
        {offer.reason ??
          t(
            'components.native-chat.chatDeleteOffer.body',
            '{{name}} asks to delete this chat. It cannot be undone.',
            { name: bot.name }
          )}
      </p>
    </NativeChatCardFrame>
  )
}
