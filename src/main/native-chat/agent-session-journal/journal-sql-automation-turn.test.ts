import { describe, expect, it } from 'vitest'
import { messageFixture, target } from './writing/journal-sql-message.test-fixture'
import { JournalSqlStatusContext } from './status/journal-sql-status-context'
import { JournalSqlScope } from './chat-reads/journal-sql-scope'
import { readJournalSqlStatusState } from './status/journal-sql-status-state'
import {
  automationTurnJournal,
  type AutomationTurnFixture
} from '../../../shared/automations/automation-turn-result.test-fixture'
import { projectStructuredAgentSessionStatusState } from '../../../shared/agent-session/view/structured-agent-session-projection'
import { structuredAgentSessionAgentStatus } from '../../../shared/agent-session/view/structured-agent-session-agent-status'
import { continueMainAgentStatus } from '../../../shared/agent-status/lifecycle/agent-lead-status-fold'
import { normalizeMainAgentStatusField } from '../../../shared/agent-status/contracts/agent-status-types'

function publishedTurn(options: AutomationTurnFixture, previous: AutomationTurnFixture[] = []) {
  const fixture = messageFixture()
  try {
    const items = [...previous.flatMap(automationTurnJournal), ...automationTurnJournal(options)]
    items.forEach(fixture.seedItem)
    const summary = readJournalSqlStatusState(
      new JournalSqlStatusContext(new JournalSqlScope(fixture.db, target.sessionId, target.epoch))
    ).summary
    const oracle = projectStructuredAgentSessionStatusState(items).summary
    expect(summary.automationTurn).toEqual(oracle.automationTurn)
    const status = structuredAgentSessionAgentStatus({
      ...summary,
      status: summary.status ?? 'idle'
    })
    const mainAgent = continueMainAgentStatus(undefined, status.mainAgent, 2000)
    const decoded: unknown = JSON.parse(JSON.stringify(mainAgent))
    return normalizeMainAgentStatusField(decoded)
  } finally {
    fixture.db.close()
  }
}

describe('host turn-bound automation result publication', () => {
  const cases: {
    name: string
    options: Partial<AutomationTurnFixture>
    quiet: boolean | undefined
  }[] = [
    { name: 'literal scheduled marker', options: {}, quiet: true },
    {
      name: 'root tool separates progress from the final quiet answer',
      options: { earlierText: 'Synthetic progress', rootToolBeforeAnswer: true },
      quiet: true
    },
    {
      name: 'meaningful final part followed by marker still delivers',
      options: { rootToolBeforeAnswer: true, finalPrefix: 'Synthetic final result' },
      quiet: false
    },
    {
      name: 'decorated marker is not literal silence',
      options: { rootToolBeforeAnswer: true, finalPrefix: '**NO_REPLY**' },
      quiet: false
    },
    {
      name: 'a child tool does not erase the root answer',
      options: {
        earlierText: 'Synthetic final result',
        rootToolBeforeAnswer: true,
        toolAgentId: 'fixture-child'
      },
      quiet: false
    },
    {
      name: 'another root turn marker cannot replace this answer',
      options: { text: 'Synthetic final result', otherTurnText: 'NO_REPLY' },
      quiet: false
    },
    { name: 'manual marker still delivers', options: { trigger: 'manual' }, quiet: false },
    { name: 'event marker still delivers', options: { trigger: 'event' }, quiet: false },
    {
      name: 'important result still delivers',
      options: { text: 'Synthetic important result' },
      quiet: false
    },
    {
      name: 'earlier meaningful prose still delivers',
      options: { earlierText: 'Synthetic result' },
      quiet: false
    },
    {
      name: 'truncated output never proves silence',
      options: { text: `${' '.repeat(256 * 1024)}NO_REPLY` },
      quiet: false
    },
    {
      name: 'missing opener preserves old behavior',
      options: { missingOpener: true },
      quiet: undefined
    },
    { name: 'missing run preserves old behavior', options: { missingRun: true }, quiet: undefined },
    { name: 'unscoped answer cannot prove silence', options: { missingScope: true }, quiet: false },
    { name: 'failure with marker still delivers', options: { failed: true }, quiet: false },
    {
      name: 'running turn carries no settled result',
      options: { running: true },
      quiet: undefined
    },
    {
      name: 'human marker carries no automation identity',
      options: { human: true },
      quiet: undefined
    }
  ]
  it.each(cases)('$name', ({ options, quiet }) => {
    const result = publishedTurn({ runId: 'synthetic-run', ...options })?.automationTurn
    expect(result?.quiet).toBe(quiet)
    if (quiet !== undefined) {
      expect(result).toEqual({
        runId: 'synthetic-run',
        turnId: 'fixture-provider-turn-1',
        trigger: options.trigger ?? 'scheduled',
        quiet
      })
    }
  })

  it('does not attach a prior quiet run to the next human turn in the same chat', () => {
    const previous = [{ runId: 'earlier-run' }]
    expect(
      publishedTurn({ runId: 'unused', human: true, turnNumber: 2, running: true }, previous)
        ?.automationTurn
    ).toBeUndefined()
    expect(
      publishedTurn({ runId: 'unused', human: true, turnNumber: 2 }, previous)?.automationTurn
    ).toBeUndefined()
  })

  it('keeps old or malformed wire data deliverable and clears a prior turn on working', () => {
    const done = { state: 'done', outcome: 'success', stateStartedAt: 1 }
    expect(normalizeMainAgentStatusField(done)?.automationTurn).toBeUndefined()
    expect(
      normalizeMainAgentStatusField({ ...done, automationTurn: { runId: 'unbound', quiet: true } })
        ?.automationTurn
    ).toBeUndefined()
    const previous = publishedTurn({ runId: 'earlier-run' })
    expect(previous?.automationTurn?.quiet).toBe(true)
    expect(
      continueMainAgentStatus(previous, { state: 'working' }, 3000).automationTurn
    ).toBeUndefined()
  })
})
