// A picked bot chat that can't go yet: the composer's notice for it, and why Send is held.
import { useMemo } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { NativeChatComposerNotice } from './composer/controls/native-chat-composer-notice'
import type { useBotChatPillChecks } from './native-chat-mention-chats'

export function useNativeChatBotPillHold(chosen: ReturnType<typeof useBotChatPillChecks>): {
  notice: NativeChatComposerNotice | null
  sendHeldReason: string | undefined
} {
  const t = useTranslate()
  const notice = useMemo((): NativeChatComposerNotice | null => {
    const held = chosen.held
    if (!held || held.pick.state !== 'unavailable') {
      return null
    }
    const { retry } = held.pick
    return {
      key: 'bot-chat-unavailable',
      kind: 'error',
      text: typeof held.pick.why === 'string' ? held.pick.why : '',
      content: held.pick.why,
      action: retry
        ? { label: t('components.native-chat.composer.retryChats', 'Retry'), onClick: retry }
        : {
            label: t('components.native-chat.composer.chooseChat', 'Choose chat'),
            onClick: () => chosen.chooser.open(held.index)
          }
    }
  }, [chosen, t])

  const sendHeldReason = useMemo(() => {
    const held = chosen.held
    if (!held) {
      return undefined
    }
    if (held.pick.state === 'unavailable') {
      return typeof held.pick.why === 'string' && held.pick.why.trim() !== ''
        ? held.pick.why
        : t('components.native-chat.composer.mentionUnavailable', "Can't send to this chat")
    }
    return t('components.native-chat.composer.mentionChecking', "Checking the bot's chat…")
  }, [chosen.held, t])

  return { notice, sendHeldReason }
}
