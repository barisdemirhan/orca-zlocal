import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { stampBotHost } from '@/lib/bot-catalog-snapshot'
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

const bot = stampBotHost('runtime:fixture-host', {
  ...fixtureCos,
  id: 'observation-bot',
  name: 'Fixture bot'
})
let instance = 0
const no = (): void => {}

export function Journey(): React.JSX.Element {
  const [id] = useState(() => ++instance)
  const [number, setNumber] = useState(0)
  const [status, setStatus] = useState<BotRunRow['status']>('dispatched')
  const [quiet, setQuiet] = useState(false)
  const [hidden, setHidden] = useState(false)
  const needs = useMemo(
    () => ({
      bot,
      botKey: 'runtime:fixture-host:observation-bot',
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
            botKey: 'runtime:fixture-host:other-observation-bot',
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
