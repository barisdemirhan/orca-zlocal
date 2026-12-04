import { useTranslate } from '@/i18n/use-translate'

import type { BotItemQuickReply } from '../../../../shared/bots/bot-item-ask'

export const BOT_ITEM_CHIP =
  'min-h-8 w-fit max-w-full rounded-[16px] border border-question-option-border px-3.5 py-1.5 text-left text-[13px] leading-[18px] [overflow-wrap:anywhere]'

export const BOT_ITEM_CHIP_RECOMMENDED =
  'border-foreground bg-foreground text-background hover:bg-foreground/90'

export function botItemChipTitle(
  reply: BotItemQuickReply,
  recommended: string
): string | undefined {
  return (
    [reply.recommended ? recommended : null, reply.detail].filter(Boolean).join('\n') || undefined
  )
}

export function BotItemChipWords({ reply }: { reply: BotItemQuickReply }): React.JSX.Element {
  const t = useTranslate()
  if (!reply.recommended) {
    return <>{reply.label}</>
  }
  // A text star, not an icon: no line break falls between it and the label's first word.
  return (
    <span>
      <span aria-hidden className="mr-[5px] text-[11px] opacity-80">
        ★
      </span>
      {reply.label}
      <span className="sr-only">, {t('bots.items.ask.recommended', 'Recommended')}</span>
    </span>
  )
}
