import { useEffect, useRef } from 'react'
import {
  botAlertVisibilityProven,
  type BotAlertVisibility
} from '../../../../shared/diagnostics/bot-alert-capture'
import type { AgentHubBotAlert } from './agent-hub-alerts'
import { botAlertObservationEnabled, observeBotAlert } from './bot-alert-observation'
import { useBotAlertCaptureId } from './bot-alert-capture-bridge'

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
    let trackedVisible: boolean | null = null
    let previousSample = ''
    let active = true
    let frame = 0
    const watched = new WeakSet<Animation>()
    const check = (cause: BotAlertVisibility['cause']): void => {
      if (!active) {
        return
      }
      const rect = element.getBoundingClientRect()
      const animations: Animation[] = []
      for (let node: HTMLElement | null = element; node; node = node.parentElement) {
        animations.push(...node.getAnimations())
      }
      const sample: BotAlertVisibility = {
        document:
          document.visibilityState === 'visible'
            ? 'visible'
            : document.visibilityState === 'hidden'
              ? 'hidden'
              : 'unknown',
        cssVisible: element.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
        hasArea: rect.width > 0 && rect.height > 0,
        inViewport:
          rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth,
        intersecting,
        trackedVisible,
        animating: animations.some((animation) => animation.playState === 'running'),
        cause
      }
      const signature = JSON.stringify({ ...sample, cause: undefined })
      if (signature !== previousSample) {
        previousSample = signature
        observeBotAlert(alert, 'sample', { visibility: sample })
      }
      for (const animation of animations) {
        if (!watched.has(animation) && animation.playState === 'running') {
          watched.add(animation)
          void animation.finished.then(
            () => {
              if (active) {
                cancelAnimationFrame(frame)
                frame = requestAnimationFrame(() => check('frame'))
              }
            },
            () => {}
          )
        }
      }
      const next = botAlertVisibilityProven(sample)
      if (next !== visible) {
        visible = next
        observeBotAlert(
          alert,
          next ? (shownId.current === alert.id ? 'visible-again' : 'visible') : 'hidden',
          { visibility: sample }
        )
        if (next) {
          shownId.current = alert.id
        }
      }
    }
    // Visibility tracking also rejects occlusion; geometry alone cannot establish display.
    const options = { threshold: 0, trackVisibility: true, delay: 100 }
    const intersection = new IntersectionObserver((entries) => {
      const entry = entries.find((candidate) => candidate.target === element)
      if (!entry) {
        return
      }
      intersecting = entry.isIntersecting
      trackedVisible =
        'isVisible' in entry && typeof entry.isVisible === 'boolean' ? entry.isVisible : null
      check('intersection')
    }, options)
    intersection.observe(element)
    const onAttributes = (): void => check('attributes')
    const onDocument = (): void => check('document')
    const onAnimation = (): void => check('animation')
    const attributes = new MutationObserver(onAttributes)
    for (let node: HTMLElement | null = element; node; node = node.parentElement) {
      attributes.observe(node, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] })
    }
    document.addEventListener('visibilitychange', onDocument)
    document.addEventListener('animationend', onAnimation)
    document.addEventListener('transitionend', onAnimation)
    check('mount')
    return () => {
      active = false
      cancelAnimationFrame(frame)
      intersection.disconnect()
      attributes.disconnect()
      document.removeEventListener('visibilitychange', onDocument)
      document.removeEventListener('animationend', onAnimation)
      document.removeEventListener('transitionend', onAnimation)
      if (visible) {
        observeBotAlert(alert, 'hidden')
      }
      observeBotAlert(alert, element.isConnected ? 'detached' : 'unmounted')
    }
  }, [alert, captureId])
  return ref
}
