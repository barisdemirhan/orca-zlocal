import { describe, expect, it } from 'vitest'
import { PANE_KEY, PANE_KEY_2, PANE_KEY_3 } from './agent-hub-activity-test-fixtures'
import { selectAgentHubAutoReadPaneKeys } from './agent-hub-finished-auto-read'
import { agentHubThreadsFor } from './agent-hub-test-fixtures'

const DAY = 24 * 60 * 60 * 1000
const NOW = 100 * DAY

const threads = agentHubThreadsFor([
  { paneKey: PANE_KEY, state: 'done', at: NOW - 7 * DAY },
  { paneKey: PANE_KEY_2, state: 'done', at: NOW - 7 * DAY + 1 },
  { paneKey: PANE_KEY_3, state: 'done', at: NOW - 30 * DAY, interrupted: true }
])

const select = (days: number, keepFailed: boolean): string[] =>
  selectAgentHubAutoReadPaneKeys(threads, { now: NOW, days, keepFailed }).sort()

describe('selectAgentHubAutoReadPaneKeys', () => {
  it('takes results at least N days old and keeps failed ones when asked', () => {
    expect(select(7, true)).toEqual([PANE_KEY])
    expect(select(7, false)).toEqual([PANE_KEY, PANE_KEY_3].sort())
  })

  it('takes nothing when set to never', () => {
    expect(select(0, false)).toEqual([])
  })
})
