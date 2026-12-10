import type { AgentJournalRenderItem } from '../agent-session/journal/agent-session-journal-types'
import type { AutomationRunTrigger } from './history/automation-run'

export type AutomationTurnFixture = {
  runId: string
  trigger?: AutomationRunTrigger
  text?: string
  running?: boolean
  failed?: boolean
  human?: boolean
  missingOpener?: boolean
  missingRun?: boolean
  missingScope?: boolean
  otherTurnText?: string
  finalPrefix?: string
  toolAgentId?: string
  rootToolBeforeAnswer?: boolean
  earlierText?: string
  turnNumber?: number
}

export function automationTurnJournal(options: AutomationTurnFixture): AgentJournalRenderItem[] {
  const n = options.turnNumber ?? 1
  const id = `fixture-turn-${n}`
  const openerId = `fixture-user-${n}`
  const sequence = n * 10
  const row = (
    itemId: string,
    offset: number,
    body: AgentJournalRenderItem['body']
  ): AgentJournalRenderItem => ({
    itemId,
    revision: 1,
    sequence: sequence + offset,
    observedAt: 1000 + sequence + offset,
    body
  })
  const turn = row(id, 1, {
    kind: 'turn',
    turnId: `fixture-provider-turn-${n}`,
    state: options.running ? 'running' : 'completed',
    ...(options.running ? {} : { outcome: options.failed ? 'failure' : 'success' }),
    userItemId: openerId,
    startedAt: 1000 + sequence,
    ...(options.running ? {} : { completedAt: 1000 + sequence + 6 })
  })
  const opener = row(openerId, 0, {
    kind: 'message',
    role: 'user',
    blocks: [{ type: 'text', text: 'Synthetic prompt' }],
    ...(!options.human && !options.missingRun
      ? {
          origin: 'automation-run',
          automationRun: {
            runId: options.runId,
            trigger: options.trigger ?? 'scheduled',
            instructionsLength: 0,
            automation: {
              id: 'fixture-automation',
              name: 'Synthetic routine',
              enabled: true,
              nextRunAt: 1,
              updatedAt: 1,
              dtstart: 1,
              rrule: '',
              workspaceId: null
            }
          }
        }
      : {})
  })
  const answer = (itemId: string, offset: number, text: string): AgentJournalRenderItem => ({
    ...row(itemId, offset, {
      kind: 'message',
      role: 'assistant',
      blocks: [{ type: 'text', text }]
    }),
    turnScope: options.missingScope ? undefined : { kind: 'turn', turnItemId: id }
  })
  return [
    ...(!options.missingOpener ? [opener] : []),
    turn,
    ...(options.earlierText ? [answer(`fixture-earlier-${n}`, 2, options.earlierText)] : []),
    ...(options.rootToolBeforeAnswer
      ? [
          {
            ...row(`fixture-tool-${n}`, 3, {
              kind: 'tool-call',
              name: 'SyntheticTool',
              input: {},
              state: 'completed'
            }),
            ...(options.toolAgentId ? { agentId: options.toolAgentId } : {}),
            turnScope: { kind: 'turn' as const, turnItemId: id }
          }
        ]
      : []),
    ...(!options.running && options.finalPrefix
      ? [answer(`fixture-final-prefix-${n}`, 4, options.finalPrefix)]
      : []),
    ...(!options.running ? [answer(`fixture-answer-${n}`, 5, options.text ?? 'NO_REPLY')] : []),
    ...(options.otherTurnText
      ? [
          {
            ...answer(`fixture-other-answer-${n}`, 9, options.otherTurnText),
            turnScope: { kind: 'turn' as const, turnItemId: 'fixture-other-turn' }
          }
        ]
      : [])
  ]
}
