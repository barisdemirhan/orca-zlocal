import { structuredAgentSessionTurnAssistantMessage } from '../../../../shared/agent-session/requests/structured-agent-session-latest-request'
import type { Worktree } from '../../../../shared/worktree/types'
import { createAutomationOutputSnapshotBuffer } from '../../../../shared/automations/automation-output-snapshot-buffer'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { publishBots, setBotHostListing, stampBotHost } from '@/lib/bot-catalog-snapshot'
import { createGlobalSettingsFixture } from '../../../../shared/settings/global-settings-test-fixture'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { fixtureCos } from '../../component-fixtures/fixture-bot-panel'
import type { AgentStatusEntry } from '../../../../shared/agent-status/contracts/agent-status-types'
import { quietScheduledBotRun, type BotRunRow } from '../../../../shared/bots/bot-activity-run'
import {
  automationTurnJournal,
  type AutomationTurnFixture
} from '../../../../shared/automations/automation-turn-result.test-fixture'
import { projectStructuredAgentSessionStatusState } from '../../../../shared/agent-session/view/structured-agent-session-projection'
import { structuredAgentSessionAgentStatus } from '../../../../shared/agent-session/view/structured-agent-session-agent-status'
import { continueMainAgentStatus } from '../../../../shared/agent-status/lifecycle/agent-lead-status-fold'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import type { Tab } from '../../../../shared/workspace-layout/tab-groups/tab-types'
import { chatPaneKey } from '../../../../shared/agent-session/view/structured-agent-session-projection'
import { makeWorktree } from './agent-hub-activity-test-fixtures'
import { agentHubChatTerminalTab } from './agent-hub-chat-tabs'
import { buildAgentHubLists } from './agent-hub-lists'
import { useAgentHubAlerts } from './use-agent-hub-alerts'
import { useAgentHubPreferences } from './use-agent-hub-settings'
import { useAgentHubBotAlerts } from './use-agent-hub-bot-alerts'
import { AgentHubBotAlertCard } from './AgentHubBotAlertCard'
import { agentHubBotAlertBubbles } from './agent-hub-bot-alert-groups'
import {
  clearAgentHubAlerts,
  dismissAgentHubAlert,
  useAgentHubAlertQueue
} from './agent-hub-alert-queue'
import { agentHubGateRequest, agentHubNotifyRequest } from './agent-hub-request-test-fixtures'
import { applyAgentHubDelivery } from './agent-hub-requests-store'

const hostId = 'runtime:fixture-server'
const sessionId = 'race-chat'
const workspaceId = 'folder:race-home'
const bot = stampBotHost(hostId, { ...fixtureCos, id: 'race-bot', folderWorkspaceId: 'race-home' })
const tab: Tab = {
  id: 'race-tab',
  entityId: sessionId,
  worktreeId: workspaceId,
  executionHostId: hostId,
  contentType: 'agent-session',
  label: 'Synthetic routine',
  groupId: 'race-group',
  customLabel: null,
  color: null,
  sortOrder: 0,
  createdAt: 1,
  agentSessionAgent: 'claude'
}
const worktree: Worktree = { ...makeWorktree(), id: workspaceId, hostId }
const paneKey = chatPaneKey(sessionId)
const needs = {
  bot,
  botKey: `${hostId}\0${bot.id}`,
  items: [],
  connectors: [],
  access: [],
  suggestions: [],
  count: 0
}
const no = (): void => {}
let instance = 0

function RaceJourney({ options }: { options: Partial<AutomationTurnFixture> }): React.JSX.Element {
  const [id, setId] = useState(() => ++instance)
  const [turn, setTurn] = useState(1)
  const [state, setState] = useState<'working' | 'done'>('working')
  const [ended, setEnded] = useState(false)
  const [human, setHuman] = useState(false)
  const entry = useMemo((): AgentStatusEntry => {
    const summary = projectStructuredAgentSessionStatusState(
      automationTurnJournal({
        ...options,
        runId: `race-run-${id}`,
        turnNumber: turn,
        running: state === 'working',
        human: options.human || human
      })
    ).summary
    const status = structuredAgentSessionAgentStatus({
      ...summary,
      status: summary.status ?? 'idle'
    })
    return {
      state: status.state,
      paneKey,
      prompt: 'Synthetic routine',
      updatedAt: 1000 + turn * 10 + (state === 'done' ? 1 : 0),
      stateStartedAt: 1000 + turn * 10 + (state === 'done' ? 1 : 0),
      stateHistory: [],
      agentType: 'claude',
      mainAgent: continueMainAgentStatus(undefined, status.mainAgent, 1000 + turn * 10)
    }
  }, [state, turn, id, options, human])
  const thread = useMemo(
    (): AgentPaneThread => ({
      paneKey,
      paneTitle: 'Synthetic routine',
      worktree,
      repo: null,
      tab: agentHubChatTerminalTab(tab),
      agentType: 'claude',
      currentAgentState: state === 'working' ? 'working' : null,
      currentAgentEntry: state === 'working' ? entry : null,
      paneEntry: entry,
      responsePreview: '',
      latestTimestamp: entry.updatedAt,
      latestEvent: null,
      events: [],
      unread: true
    }),
    [entry, state]
  )
  const lists = useMemo(() => buildAgentHubLists([thread]), [thread])
  const preferences = useAgentHubPreferences()
  useAgentHubAlerts(lists, preferences)
  const activity = useMemo(() => {
    const output = createAutomationOutputSnapshotBuffer()
    const resultItems = automationTurnJournal({ ...options, runId: `race-run-${id}` })
    const resultText = structuredAgentSessionTurnAssistantMessage(resultItems, 'fixture-turn-1')
    output.append(resultText)
    const row: BotRunRow = {
      kind: 'run',
      key: `run:${id}`,
      runId: `race-run-${id}`,
      automationId: 'race-automation',
      automationName: 'Synthetic routine',
      sessionId,
      status: ended ? (options.failed ? 'dispatch_failed' : 'completed') : 'dispatched',
      quiet:
        ended &&
        quietScheduledBotRun({
          status: options.failed ? 'dispatch_failed' : 'completed',
          trigger: options.trigger ?? 'scheduled',
          outputSnapshot: output.snapshot()
        }),
      dot: null,
      at: 1000
    }
    return { inProgress: ended ? [] : [row], completed: ended ? [row] : [] }
  }, [ended, id, options])
  useAgentHubBotAlerts(needs, true, activity)
  const queue = useAgentHubAlertQueue()
  const actions = {
    threadDone: () => setState('done'),
    runDone: () => setEnded(true),
    userStart: () => {
      setHuman(true)
      setTurn((value) => value + 1)
      setState('working')
    },
    userDone: () => setState('done'),
    newRun: () => {
      setHuman(false)
      setId(++instance)
      setTurn((value) => value + 1)
      setState('working')
      setEnded(false)
    },
    approval: () => {
      const request = agentHubGateRequest()
      applyAgentHubDelivery('fixture-server', {
        ...request,
        requestId: `race-approval-${id}`,
        caller: { ...request.caller, botId: bot.id, paneKey },
        target: { paneKey, terminalHandle: 'race-terminal' },
        createdAt: Date.now()
      })
    },
    permission: () => {
      const request = agentHubGateRequest()
      applyAgentHubDelivery('fixture-server', {
        kind: 'consent',
        requestId: `race-permission-${id}`,
        caller: { ...request.caller, botId: bot.id, paneKey },
        target: { paneKey, terminalHandle: 'race-terminal' },
        createdAt: Date.now(),
        expiresAt: Number.MAX_SAFE_INTEGER,
        operation: { kind: 'canvas', action: 'open' }
      })
    },
    blocker: () => {
      const request = agentHubNotifyRequest({ level: 'needs-you' })
      applyAgentHubDelivery('fixture-server', {
        ...request,
        requestId: `race-blocker-${id}`,
        caller: { ...request.caller, botId: bot.id, paneKey },
        target: { paneKey, terminalHandle: 'race-terminal' },
        createdAt: Date.now()
      })
    },
    notice: () => {
      const request = agentHubNotifyRequest({ level: 'done' })
      applyAgentHubDelivery('fixture-server', {
        ...request,
        requestId: `race-notice-${id}`,
        caller: { ...request.caller, botId: bot.id, paneKey },
        target: { paneKey, terminalHandle: 'race-terminal' },
        createdAt: Date.now()
      })
    },
    clear: clearAgentHubAlerts
  }
  return (
    <div className="flex flex-col gap-4 bg-background p-4">
      <div className="flex flex-wrap gap-2">
        {Object.entries(actions).map(([name, action]) => (
          <Button key={name} size="xs" variant="outline" data-race-action={name} onClick={action}>
            {name}
          </Button>
        ))}
      </div>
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
  )
}

function raceFixture(options: Partial<AutomationTurnFixture> = {}) {
  return defineFixture({
    width: 500,
    store: {
      settings: createGlobalSettingsFixture({
        experimentalAgentHub: true,
        botsEnabled: true,
        agentHubBotAlertSound: false,
        agentHubAlertSound: false
      }),
      unifiedTabsByWorktree: { [workspaceId]: [tab] },
      activeWorktreeId: null
    },
    setup: () => {
      clearAgentHubAlerts()
      setBotHostListing({ hosts: [{ hostId, state: 'live' }], updateNeeded: [] })
      publishBots([bot], undefined, hostId)
      sessionStorage.setItem('orca.botAlertObservation', '1')
      sessionStorage.setItem('orca.botAlertObservationTarget', `${hostId}:${bot.id}`)
    },
    render: () => <RaceJourney options={options} />
  })
}
export const chatBeforeRun = raceFixture()
export const manual = raceFixture({ trigger: 'manual' })
export const event = raceFixture({ trigger: 'event' })
export const result = raceFixture({ text: 'Synthetic important result' })
export const failure = raceFixture({ failed: true })
export const legacy = raceFixture({ missingRun: true })
export const missing = raceFixture({ missingScope: true })

export const progressThenQuiet = raceFixture({
  earlierText: 'Synthetic progress',
  rootToolBeforeAnswer: true
})

export const finalParts = raceFixture({
  rootToolBeforeAnswer: true,
  finalPrefix: 'Synthetic final result'
})
export const resultWithMarker = raceFixture({ text: 'Synthetic final result\nNO_REPLY' })
export const decoratedThenMarker = raceFixture({
  rootToolBeforeAnswer: true,
  finalPrefix: '**NO_REPLY**'
})

export const legacyProgress = raceFixture({
  earlierText: 'Synthetic progress',
  rootToolBeforeAnswer: true,
  missingRun: true
})
export const otherTurnMarker = raceFixture({
  text: 'Synthetic final result',
  otherTurnText: 'NO_REPLY'
})
