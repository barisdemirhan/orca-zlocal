import { useEffect, useEffectEvent } from 'react'
import type { BotAlertLifetime } from '../../../../shared/diagnostics/bot-alert-capture'

export const BOT_RESULT_VISIBLE_MS = 7000
export const BOT_FAILURE_VISIBLE_MS = 12_000
export const BOT_ANSWERED_VISIBLE_MS = 1800

/** Why a plain timer: the stack owns hover and focus, so one pause covers every bubble in it. */
export function useAgentHubBotBubbleLifetime(
  key: string,
  ms: number | null,
  held: boolean,
  onClose: () => void,
  onLifetime?: (event: BotAlertLifetime) => void
): void {
  const close = useEffectEvent(onClose)
  const readObserver = useEffectEvent(() => onLifetime)
  useEffect(() => {
    const observe = readObserver()
    if (ms === null || held) {
      observe?.({ state: ms === null ? 'disabled' : 'paused' })
      return
    }
    const dueAt = Date.now() + ms
    let fired = false
    observe?.({ state: 'armed', dueAt, delayMs: ms })
    const timer = setTimeout(() => {
      fired = true
      observe?.({ state: 'fired', dueAt, delayMs: ms })
      close()
    }, ms)
    return () => {
      clearTimeout(timer)
      if (!fired) {
        observe?.({ state: 'cancelled', dueAt, delayMs: ms })
      }
    }
  }, [key, ms, held])
}
