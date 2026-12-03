import type { Bot } from '../../../../shared/bot-types'
import type { AgentHubAlert, AgentHubBotAlert } from './agent-hub-alerts'
import type { OrbBotRunFacts, OrbBotRunObservation } from './agent-hub-orb-bot-bubble'

type Observation = {
  sequence: number
  at: number
  eventId: string
  type: string
  phase: string
  target: string
  surface: string
  cardCount: number
  runIds?: readonly string[]
  status?: string
  quiet?: boolean
}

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

/** Candidate-window opt-in only; no result, prompt, title or tool input enters the ledger. */
export function botAlertObservationEnabled(target?: string): boolean {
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
  if (!startedAt) {
    try {
      Object.defineProperty(window, '__orcaBotAlertObservation', {
        configurable: true,
        get: (): Snapshot => ({
          startedAt,
          dropped,
          events: events.map((entry) => ({
            ...entry,
            ...(entry.runIds ? { runIds: [...entry.runIds] } : {})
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
  events.push({ ...event, at: Date.now(), sequence: ++sequence })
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
): void {
  const { subject, bot } = alert.bot
  record({
    eventId: alert.id,
    ...(subject.type === 'runs' ? { runIds: subject.runs.map((run) => run.runId) } : {}),
    type: `${subject.type}:${alert.kind}`,
    phase,
    target: `${bot.hostId}:${bot.id}`,
    surface: 'bot-card',
    cardCount: phase === 'visible' ? 1 : 0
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
