import { useEffect, useRef } from 'react'
import type { AgentHubBotAlert } from './agent-hub-alerts'
import { botAlertObservationEnabled, observeBotAlert } from './bot-alert-observation'
import { useBotAlertCaptureId } from './bot-alert-capture-bridge'

/** Queue admission is not display: count only a laid-out card in a visible renderer viewport. */
export function useBotAlertVisibility(alert: AgentHubBotAlert | undefined) {
  const ref = useRef<HTMLDivElement>(null)
  const shownId = useRef<string | null>(null)
  const captureId = useBotAlertCaptureId()
  const previousCapture = useRef<string | null>(null)
  useEffect(() => {
    const element = ref.current
    if (
      !alert ||
      !element ||
      !botAlertObservationEnabled(`${alert.bot.bot.hostId}:${alert.bot.bot.id}`)
    ) {
      return
    }
    observeBotAlert(alert, 'mounted')
    if (previousCapture.current !== captureId) {
      shownId.current = null
      previousCapture.current = captureId
    }
    let visible = false
    let intersecting = false
    const check = (): void => {
      const rect = element.getBoundingClientRect()
      const next =
        intersecting &&
        document.visibilityState === 'visible' &&
        element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.right > 0 &&
        rect.top < innerHeight &&
        rect.left < innerWidth
      if (next !== visible) {
        visible = next
        if (next) {
          observeBotAlert(alert, shownId.current === alert.id ? 'visible-again' : 'visible')
          shownId.current = alert.id
        } else if (!next) {
          observeBotAlert(alert, 'hidden')
        }
      }
    }
    const intersection = new IntersectionObserver((entries) => {
      intersecting = entries.some((entry) => entry.isIntersecting)
      check()
    })
    intersection.observe(element)
    const attributes = new MutationObserver(check)
    for (let node: HTMLElement | null = element; node; node = node.parentElement) {
      attributes.observe(node, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] })
    }
    document.addEventListener('visibilitychange', check)
    document.addEventListener('animationend', check)
    document.addEventListener('transitionend', check)
    return () => {
      intersection.disconnect()
      attributes.disconnect()
      document.removeEventListener('visibilitychange', check)
      document.removeEventListener('animationend', check)
      document.removeEventListener('transitionend', check)
      if (visible) {
        observeBotAlert(alert, 'hidden')
      }
      observeBotAlert(alert, element.isConnected ? 'detached' : 'unmounted')
    }
  }, [alert, captureId])
  return ref
}
