import { useEffect, useSyncExternalStore } from 'react'
import type {
  BotAlertCaptureApi,
  BotAlertCaptureControl,
  BotAlertRendererEvent
} from '../../../../shared/diagnostics/bot-alert-capture'

let active: {
  control: Exclude<BotAlertCaptureControl, { stopped: true }>
  api: BotAlertCaptureApi
  sequence: number
} | null = null
let timer: ReturnType<typeof setTimeout> | null = null
const listeners = new Set<() => void>()
const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const snapshot = (): string | null => active?.control.captureId ?? null
export const botAlertCaptureIdentity = snapshot

function stop(): void {
  const previous = active
  active = null
  if (timer !== null) {
    clearTimeout(timer)
  }
  timer = null
  if (previous) {
    try {
      previous.api.acknowledge({
        captureId: previous.control.captureId,
        sequence: previous.sequence,
        stopped: true
      })
    } catch {
      /* A missing final ACK leaves the native capture explicitly incomplete. */
    }
    for (const listener of listeners) {
      listener()
    }
  }
}

function apply(api: BotAlertCaptureApi, control: BotAlertCaptureControl): void {
  if ('stopped' in control) {
    if (active?.control.captureId === control.captureId) {
      stop()
    }
    return
  }
  if (control.expiresAt <= Date.now() || control.captureId === active?.control.captureId) {
    return
  }
  stop()
  try {
    sessionStorage.removeItem('orca.botAlertObservation')
    sessionStorage.removeItem('orca.botAlertObservationTarget')
  } catch {
    /* Native capture does not require renderer storage access. */
  }
  active = { control, api, sequence: 0 }
  timer = setTimeout(stop, control.expiresAt - Date.now())
  try {
    api.acknowledge({ captureId: control.captureId, sequence: 0, stopped: false })
  } catch {
    /* Delivery stays independent of diagnostic readiness. */
  }
  for (const listener of listeners) {
    listener()
  }
}

export function useBotAlertCaptureId(): string | null {
  return useSyncExternalStore(subscribe, snapshot, () => null)
}

export function botAlertCaptureTarget(): string | null {
  if (active && active.control.expiresAt <= Date.now()) {
    stop()
  }
  return active ? `${active.control.hostId}:${active.control.botId}` : null
}

export function sendBotAlertCaptureEvent(event: BotAlertRendererEvent): void {
  if (botAlertCaptureTarget() !== event.target || !active) {
    return
  }
  const sequence = ++active.sequence
  try {
    active.api.sendEvent({ captureId: active.control.captureId, sequence, event })
  } catch {
    /* The final sequence ACK accounts for unsent events. */
  }
}

export function useBotAlertCaptureBridge(): void {
  useEffect(() => {
    const api = window.api?.botAlertCapture
    if (
      !api ||
      typeof api.getControl !== 'function' ||
      typeof api.onControl !== 'function' ||
      typeof api.sendEvent !== 'function' ||
      typeof api.acknowledge !== 'function'
    ) {
      return
    }
    let alive = true
    let generation = 0
    const unsubscribe = api.onControl((control) => {
      generation += 1
      apply(api, control)
    })
    const initialGeneration = generation
    void api
      .getControl()
      .then((control) => {
        if (alive && generation === initialGeneration && control) {
          apply(api, control)
        }
      })
      .catch(() => {})
    return () => {
      alive = false
      unsubscribe()
      stop()
    }
  }, [])
}
