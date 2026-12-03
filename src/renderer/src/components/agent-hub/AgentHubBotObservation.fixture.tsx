import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { createGlobalSettingsFixture } from '../../../../shared/settings/global-settings-test-fixture'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { fixtureCos } from '../../component-fixtures/fixture-bot-panel'
import type { BotRunRow } from '../../../../shared/bots/bot-activity-model'
import { AgentHubBotAlertCard } from './AgentHubBotAlertCard'
import {
  clearAgentHubAlerts,
  dismissAgentHubAlert,
  pushAgentHubAlerts,
  useAgentHubAlertQueue
} from './agent-hub-alert-queue'
import { agentHubBotAlertBubbles } from './agent-hub-bot-alert-groups'
import { agentHubGateRequest } from './agent-hub-request-test-fixtures'
import { applyAgentHubDelivery } from './agent-hub-requests-store'
import { useAgentHubBotAlerts } from './use-agent-hub-bot-alerts'

const bot = { ...fixtureCos, id: 'observation-bot', name: 'Fixture bot' }
let instance = 0
const no = (): void => {}

function Journey(): React.JSX.Element {
  const [id] = useState(() => ++instance)
  const [number, setNumber] = useState(0)
  const [status, setStatus] = useState<BotRunRow['status']>('dispatched')
  const [quiet, setQuiet] = useState(false)
  const [hidden, setHidden] = useState(false)
  const needs = useMemo(
    () => ({
      bot,
      botKey: 'local:observation-bot',
      items: [],
      connectors: [],
      access: [],
      suggestions: [],
      count: 0
    }),
    []
  )
  const activity = useMemo(() => {
    const row: BotRunRow = {
      kind: 'run',
      key: `run:${id}:${number}`,
      runId: `fixture-run-${id}-${number}`,
      automationId: 'fixture-automation',
      automationName: 'Synthetic routine',
      sessionId: 'fixture-chat',
      status,
      quiet,
      dot: null,
      at: 1
    }
    return {
      inProgress: number > 0 && status === 'dispatched' ? [row] : [],
      completed: number > 0 && status !== 'dispatched' ? [row] : []
    }
  }, [id, number, status, quiet])
  useAgentHubBotAlerts(needs, true, activity)
  const queue = useAgentHubAlertQueue()
  const approval = (): void => {
    clearAgentHubAlerts()
    const request = {
      ...agentHubGateRequest(),
      requestId: `fixture-approval-${id}`,
      question: 'Synthetic approval',
      createdAt: Date.now()
    }
    applyAgentHubDelivery('local', request)
    const alert = { id: request.requestId, kind: 'approval' as const, host: 'local', request }
    pushAgentHubAlerts([
      {
        id: `bot:${request.requestId}`,
        kind: 'ask',
        bot: { bot, botKey: needs.botKey, at: Date.now(), subject: { type: 'request', alert } }
      }
    ])
  }
  const actions = {
    start: () => {
      clearAgentHubAlerts()
      setNumber((value) => value + 1)
      setQuiet(false)
      setStatus('dispatched')
    },
    quiet: () => {
      setQuiet(true)
      setStatus('completed')
    },
    result: () => {
      setQuiet(false)
      setStatus('completed')
    },
    failure: () => {
      setQuiet(true)
      setStatus('dispatch_failed')
    },
    approval,
    other: () =>
      pushAgentHubAlerts([
        {
          id: 'fixture-other',
          kind: 'done',
          bot: {
            bot: { ...bot, id: 'other-observation-bot' },
            botKey: 'local:other-observation-bot',
            at: 1,
            subject: {
              type: 'runs',
              runs: [
                {
                  runId: 'fixture-other-run',
                  automationId: 'fixture-other-automation',
                  name: 'Synthetic other result',
                  sessionId: null,
                  failed: false
                }
              ]
            }
          }
        }
      ]),
    hide: () => setHidden(true),
    show: () => setHidden(false)
  }
  return (
    <div className="flex flex-col gap-4 bg-background p-4">
      <div className="flex flex-wrap gap-2">
        {Object.entries(actions).map(([name, action]) => (
          <Button
            key={name}
            size="xs"
            variant="outline"
            data-observation-action={name}
            onClick={action}
          >
            {name}
          </Button>
        ))}
      </div>
      <div style={{ display: hidden ? 'none' : undefined }}>
        {agentHubBotAlertBubbles(queue).map((group) => (
          <AgentHubBotAlertCard
            key={group.lead.id}
            {...group}
            arrival={1}
            onDismiss={dismissAgentHubAlert}
            reduceMotion={false}
            answerKeys={false}
            onOpenAlert={no}
            held
            presentationOf={() => ({
              title: 'Synthetic approval',
              targetTitle: 'Fixture',
              target: null,
              location: { group: null, project: 'Fixture', workspace: null }
            })}
          />
        ))}
      </div>
    </div>
  )
}

const trace = () => window.__orcaBotAlertObservation?.events ?? []
const click = (frame: HTMLElement, action: string): void =>
  frame.querySelector<HTMLButtonElement>(`[data-observation-action="${action}"]`)?.click()
async function waitFor(condition: () => boolean): Promise<void> {
  const end = Date.now() + 5000
  while (!condition()) {
    if (Date.now() >= end) {
      throw new Error('Observation condition did not arrive')
    }
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}
const paint = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  )
function requireCount(actual: number, expected: number, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: ${actual}, expected ${expected}`)
  }
}
async function start(frame: HTMLElement): Promise<string> {
  const before = trace().length
  click(frame, 'start')
  await waitFor(() =>
    trace()
      .slice(before)
      .some((event) => event.phase === 'received' && event.status === 'dispatched')
  )
  return trace()
    .slice(before)
    .find((event) => event.phase === 'received' && event.status === 'dispatched')!.eventId
}
const count = (runId: string, phase: string): number =>
  trace().filter((event) => event.runIds?.includes(runId) && event.phase === phase).length

export const defaultOff = defineFixture({
  width: 500,
  store: { settings: createGlobalSettingsFixture({ agentHubBotAlertSound: false }) },
  setup: () => {
    sessionStorage.removeItem('orca.botAlertObservation')
    sessionStorage.removeItem('orca.botAlertObservationTarget')
    clearAgentHubAlerts()
  },
  render: () => <Journey />,
  interact: async (frame) => {
    const before = trace().length
    click(frame, 'start')
    await paint()
    click(frame, 'result')
    await waitFor(() => Boolean(frame.querySelector('[data-agent-hub-bot-bubble="result"]')))
    await paint()
    requireCount(trace().length, before, 'default-off ledger writes')
  }
})

export const visibleJourney = defineFixture({
  width: 500,
  store: { settings: createGlobalSettingsFixture({ agentHubBotAlertSound: false }) },
  setup: () => {
    sessionStorage.setItem('orca.botAlertObservationTarget', 'local:observation-bot')
    sessionStorage.setItem('orca.botAlertObservation', '1')
    clearAgentHubAlerts()
  },
  render: () => <Journey />,
  interact: async (frame) => {
    const quietRun = await start(frame)
    click(frame, 'quiet')
    await waitFor(() => count(quietRun, 'quiet') === 1)
    await paint()
    requireCount(count(quietRun, 'queued'), 0, 'quiet queue')
    requireCount(count(quietRun, 'visible'), 0, 'quiet cards')
    click(frame, 'hide')
    const resultRun = await start(frame)
    click(frame, 'result')
    await waitFor(() => count(resultRun, 'queued') === 1)
    await paint()
    requireCount(count(resultRun, 'visible'), 0, 'hidden queue is not display')
    click(frame, 'show')
    await waitFor(() => count(resultRun, 'visible') === 1)
    const failureRun = await start(frame)
    click(frame, 'failure')
    await waitFor(() => count(failureRun, 'visible') === 1)
    const before = trace().length
    click(frame, 'approval')
    await waitFor(() =>
      trace()
        .slice(before)
        .some((event) => event.type === 'request:ask' && event.phase === 'visible')
    )
    requireCount(
      trace()
        .slice(before)
        .filter((event) => event.type === 'request:ask' && event.phase === 'visible').length,
      1,
      'approval cards'
    )
    const selectedEvents = trace().length
    click(frame, 'other')
    await waitFor(() => frame.querySelectorAll('[data-agent-hub-bot-bubble]').length === 2)
    await paint()
    requireCount(trace().length, selectedEvents, 'other target is not collected')
    if (JSON.stringify(trace()).includes('Synthetic')) {
      throw new Error('Observation collected content')
    }
    if (window.__orcaBotAlertObservation?.dropped) {
      throw new Error('Observation overflowed')
    }
  }
})
