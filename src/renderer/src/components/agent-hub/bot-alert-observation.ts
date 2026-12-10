import type { Bot } from '../../../../shared/bot-types'
import type { AgentHubAlert, AgentHubBotAlert } from './agent-hub-alerts'
import type { OrbBotRunFacts, OrbBotRunObservation } from './agent-hub-orb-bot-bubble'
import type {
  BotAlertRendererEvent,
  BotAlertVisibility,
  BotAlertLifetime
} from '../../../../shared/diagnostics/bot-alert-capture'
import {
  botAlertCaptureTarget,
  botAlertCaptureIdentity,
  sendBotAlertCaptureEvent
} from './bot-alert-capture-bridge'

type Observation = BotAlertRendererEvent

type Snapshot = {
  startedAt: number
  dropped: number
  events: readonly Observation[]
}

declare global {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- Window augmentation requires an interface.
  interface Window {
    readonly __orcaBotAlertObservation?: Snapshot
  }
}

const events: Observation[] = []
let startedAt = 0
let sequence = 0
let dropped = 0
let captureTarget: string | null = null

/** Candidate-window opt-in only; no result, prompt, title or tool input enters the ledger. */
export function botAlertObservationEnabled(target?: string): boolean {
  const selectedCapture = botAlertCaptureTarget()
  if (selectedCapture) {
    return target === undefined || selectedCapture === target
  }
  try {
    if (
      typeof window === 'undefined' ||
      sessionStorage.getItem('orca.botAlertObservation') !== '1'
    ) {
      return false
    }
    const selected = sessionStorage.getItem('orca.botAlertObservationTarget')
    return Boolean(selected && (target === undefined || target === selected))
  } catch {
    return false
  }
}

function record(event: Omit<Observation, 'sequence' | 'at'>): void {
  if (!botAlertObservationEnabled(event.target)) {
    return
  }
  const captureId = botAlertCaptureIdentity()
  if (captureTarget !== captureId) {
    captureTarget = captureId
    events.length = 0
    sequence = 0
    dropped = 0
  }
  if (!startedAt) {
    try {
      Object.defineProperty(window, '__orcaBotAlertObservation', {
        configurable: true,
        get: (): Snapshot => ({
          startedAt,
          dropped,
          events: events.map((entry) => ({
            ...entry,
            ...(entry.runIds ? { runIds: [...entry.runIds] } : {}),
            ...(entry.visibility ? { visibility: { ...entry.visibility } } : {}),
            ...(entry.lifetime ? { lifetime: { ...entry.lifetime } } : {})
          }))
        })
      })
      startedAt = Date.now()
    } catch {
      return
    }
  }
  if (
    event.phase === 'received' &&
    events.some(
      (entry) =>
        entry.phase === event.phase &&
        entry.eventId === event.eventId &&
        entry.target === event.target &&
        entry.surface === event.surface &&
        entry.status === event.status &&
        entry.quiet === event.quiet
    )
  ) {
    return
  }
  const observation = { ...event, at: Date.now(), sequence: ++sequence }
  events.push(observation)
  sendBotAlertCaptureEvent(observation)
  if (events.length > 256) {
    events.shift()
    dropped += 1
  }
}

export function observeBotRunDecisions(
  bot: Pick<Bot, 'id' | 'hostId'> | null,
  surface: 'bot-card' | 'orb-caption'
): ((run: OrbBotRunFacts, phase: OrbBotRunObservation) => void) | undefined {
  if (!bot || !botAlertObservationEnabled(`${bot.hostId}:${bot.id}`)) {
    return undefined
  }
  return (run, phase) =>
    record({
      eventId: run.runId,
      runIds: [run.runId],
      type: 'run',
      phase,
      target: `${bot.hostId}:${bot.id}`,
      surface,
      status: run.status,
      quiet: run.quiet,
      cardCount: 0
    })
}

export function observeBotAlert(
  alert: AgentHubBotAlert,
  phase:
    | 'queued'
    | 'dropped'
    | 'mounted'
    | 'visible'
    | 'visible-again'
    | 'hidden'
    | 'detached'
    | 'unmounted'
    | 'sample'
    | 'lifetime'
    | 'dismiss-requested',
  detail?: {
    visibility?: BotAlertVisibility
    lifetime?: BotAlertLifetime
    dismissCause?: 'timer' | 'action'
  }
): void {
  const { subject, bot } = alert.bot
  const bounded = botAlertCaptureTarget() === `${bot.hostId}:${bot.id}`
  if (!bounded && (phase === 'sample' || phase === 'lifetime' || phase === 'dismiss-requested')) {
    return
  }
  record({
    ...(bounded ? detail : {}),
    eventId: alert.id,
    ...(subject.type === 'runs'
      ? { runIds: subject.runs.map((run) => run.runId) }
      : subject.type === 'thread' && subject.runId
        ? { runIds: [subject.runId] }
        : {}),
    type: `${subject.type}:${alert.kind}`,
    phase,
    target: `${bot.hostId}:${bot.id}`,
    surface: 'bot-card',
    cardCount: phase === 'visible' ? 1 : 0
  })
}

export function observeBotThreadDecision(
  bot: Pick<Bot, 'id' | 'hostId'>,
  eventId: string,
  runId: string,
  quiet: boolean
): void {
  record({
    eventId,
    runIds: [runId],
    type: 'thread:done',
    phase: quiet ? 'quiet' : 'received',
    quiet,
    target: `${bot.hostId}:${bot.id}`,
    surface: 'bot-card',
    cardCount: 0
  })
}

export function observeQueuedBotAlerts(
  alerts: readonly AgentHubAlert[],
  kept: ReadonlySet<AgentHubAlert>
): void {
  for (const alert of alerts) {
    if (alert.bot) {
      observeBotAlert(alert, kept.has(alert) ? 'queued' : 'dropped')
    }
  }
}
