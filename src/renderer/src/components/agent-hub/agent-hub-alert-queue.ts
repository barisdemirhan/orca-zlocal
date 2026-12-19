import { useSyncExternalStore } from 'react'
import {
  agentHubAlertPaneKey,
  agentHubAlertRequest,
  rememberRaisedAlertIds,
  type AgentHubAlert
} from './agent-hub-alerts'
import { answerAgentHubRequest } from './agent-hub-request-answer'
import type { AgentHubRequestsState } from './agent-hub-requests-store'
import { observeQueuedBotAlerts } from './bot-alert-observation'

// A burst (several agents finishing together) shows the newest few, not a backlog.
const MAX_QUEUED_ALERTS = 5
// Why more for bots: past five bubbles the rest fold into a chip, so the queue must still hold them.
const MAX_QUEUED_BOT_ALERTS = 12

let queue: readonly AgentHubAlert[] = []
const listeners = new Set<() => void>()
const announcedRuns = new Set<string>()

/** Both status and activity publish a run's end; only exact host/bot/run identities coalesce. */
function unannouncedRunAlert(alert: AgentHubAlert): AgentHubAlert | null {
  if (!alert.bot || alert.kind === 'ask') {
    return alert
  }
  const { subject, botKey } = alert.bot
  const key = (runId: string, failed: boolean): string => JSON.stringify([botKey, runId, failed])
  if (subject.type === 'thread' && subject.runId) {
    if (announcedRuns.has(key(subject.runId, alert.kind === 'failure'))) {
      return null
    }
    rememberRaisedAlertIds(announcedRuns, [key(subject.runId, alert.kind === 'failure')])
  } else if (subject.type === 'runs') {
    const runs = subject.runs.filter((run) => !announcedRuns.has(key(run.runId, run.failed)))
    if (runs.length === 0) {
      return null
    }
    rememberRaisedAlertIds(
      announcedRuns,
      runs.map((run) => key(run.runId, run.failed))
    )
    return {
      ...alert,
      kind: runs.some((run) => run.failed) ? 'failure' : 'done',
      bot: { ...alert.bot, subject: { type: 'runs', runs } }
    }
  }
  return alert
}

function emit(next: readonly AgentHubAlert[]): void {
  queue = next
  for (const listener of listeners) {
    listener()
  }
}

/** Newer alerts for the same pane replace older ones; the oldest drop past the cap. */
export function pushAgentHubAlerts(alerts: readonly AgentHubAlert[]): void {
  const newestByPane = new Map<string, AgentHubAlert>()
  for (const candidate of alerts) {
    const alert = unannouncedRunAlert(candidate)
    if (!alert) {
      continue
    }
    const pane = agentHubAlertPaneKey(alert)
    newestByPane.delete(pane)
    newestByPane.set(pane, alert)
  }
  const fresh = [...newestByPane.values()]
  const panes = new Set(fresh.map(agentHubAlertPaneKey))
  const merged = [...queue.filter((alert) => !panes.has(agentHubAlertPaneKey(alert))), ...fresh]
  const kept = new Set<AgentHubAlert>([
    ...merged.filter((alert) => alert.bot).slice(-MAX_QUEUED_BOT_ALERTS),
    ...merged.filter((alert) => !alert.bot).slice(-MAX_QUEUED_ALERTS)
  ])
  emit(merged.filter((alert) => kept.has(alert)))
  observeQueuedBotAlerts(fresh, kept)
}

/** A notice that closes on every desktop once its bubble goes; needs-you ones wait in the Inbox. */
function acknowledgesOnBubbleExit(alert: AgentHubAlert): boolean {
  const request = agentHubAlertRequest(alert)
  return request?.request.kind === 'notify' && request.request.level !== 'needs-you'
}

export function dismissAgentHubAlert(id: string): void {
  const alert = queue.find((entry) => entry.id === id)
  const request = alert ? agentHubAlertRequest(alert) : null
  if (alert && request && acknowledgesOnBubbleExit(alert)) {
    void answerAgentHubRequest(request.host, request.request.requestId, { kind: 'ack' })
    return
  }
  emit(queue.filter((alert) => alert.id !== id))
}

/** Drops a bot chat's question once the chat stops asking: those bubbles have no timer of their own. */
export function pruneAgentHubBotChatAsks(waiting: ReadonlySet<string>): void {
  const next = queue.filter(
    (alert) =>
      alert.kind !== 'ask' ||
      alert.bot?.subject.type !== 'thread' ||
      waiting.has(alert.bot.subject.alert.id)
  )
  if (next.length !== queue.length) {
    emit(next)
  }
}

export function pruneAgentHubRequestAlerts(state: AgentHubRequestsState): void {
  const next = queue.filter((alert) => {
    const pending = agentHubAlertRequest(alert)
    if (!pending) {
      return true
    }
    const view = state.get(pending.host)
    return Boolean(
      view?.pendingGates.has(pending.request.requestId) ||
      view?.pendingAsks.has(pending.request.requestId) ||
      view?.pendingConsents.has(pending.request.requestId) ||
      view?.notifications.has(pending.request.requestId)
    )
  })
  if (next.length !== queue.length) {
    emit(next)
  }
}

export function clearAgentHubAlerts(): void {
  if (queue.length > 0) {
    for (const alert of queue) {
      const request = agentHubAlertRequest(alert)
      if (request && acknowledgesOnBubbleExit(alert)) {
        void answerAgentHubRequest(request.host, request.request.requestId, { kind: 'ack' })
      }
    }
    // Acknowledged notices stay queued until the host closes them; the rest leave the bubble stack.
    emit(queue.filter(acknowledgesOnBubbleExit))
  }
}

export function readAgentHubAlertQueue(): readonly AgentHubAlert[] {
  return queue
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAgentHubAlertQueue(): readonly AgentHubAlert[] {
  return useSyncExternalStore(subscribe, readAgentHubAlertQueue)
}
