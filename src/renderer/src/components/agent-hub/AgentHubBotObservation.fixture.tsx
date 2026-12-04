import { createGlobalSettingsFixture } from '../../../../shared/settings/global-settings-test-fixture'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { clearAgentHubAlerts } from './agent-hub-alert-queue'
import { Journey } from './agent-hub-bot-observation-test-fixtures'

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
    sessionStorage.setItem('orca.botAlertObservationTarget', 'runtime:fixture-host:observation-bot')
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
