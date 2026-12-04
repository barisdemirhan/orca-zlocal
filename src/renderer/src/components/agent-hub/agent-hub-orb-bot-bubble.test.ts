import { describe, expect, it } from 'vitest'
import { quietScheduledBotRun } from '../../../../shared/bots/bot-activity-run'
import {
  EMPTY_SUGGESTION_LEDGER,
  detectOrbBotRunEvents,
  orbSuggestionAllowed,
  pickOrbBotBubble,
  recordOrbSuggestionShown,
  type OrbBotBubble,
  type OrbBotRunFacts
} from './agent-hub-orb-bot-bubble'

const run = (runId: string, status: OrbBotRunFacts['status']): OrbBotRunFacts => ({
  runId,
  automationId: 'auto',
  name: 'Tidy',
  status,
  sessionId: null,
  running: status === 'dispatched',
  at: 1
})

describe('run transitions', () => {
  it('silences only a scheduled literal marker, retaining other triggers and actual results', () => {
    const snapshot = {
      format: 'plain_text' as const,
      content: 'NO_REPLY',
      capturedAt: 1,
      truncated: false
    }
    for (const [trigger, content, truncated, expected] of [
      ['scheduled', 'NO_REPLY', false, []],
      ['event', 'NO_REPLY', false, ['result']],
      ['manual', 'NO_REPLY', false, ['result']],
      [undefined, 'NO_REPLY', false, ['result']],
      ['scheduled', 'A result. NO_REPLY', false, ['result']],
      ['scheduled', '`NO_REPLY`', false, ['result']],
      ['scheduled', 'NO_REPLY', true, ['result']]
    ] as const) {
      const quiet = quietScheduledBotRun({
        status: 'completed',
        trigger,
        outputSnapshot: { ...snapshot, content, truncated }
      })
      const completed = { ...run('run-1', 'completed'), quiet }
      expect(
        detectOrbBotRunEvents(new Map([['run-1', 'Tidy']]), [completed]).events.map(
          (event) => event.kind
        )
      ).toEqual(expected)
    }
  })

  it('retires quiet runs without losing failures, later results or unknown-host completions', () => {
    const chat = {
      ...run('run-1', 'dispatched'),
      sessionId: 'chat-1',
      at: 1
    }
    const started = detectOrbBotRunEvents(new Map(), [chat])
    const completed = { ...chat, status: 'completed' as const, running: false, quiet: true }
    const settled = detectOrbBotRunEvents(started.running, [completed])
    expect(settled.events).toEqual([])
    expect(detectOrbBotRunEvents(settled.running, [completed]).events).toEqual([])
    const later = detectOrbBotRunEvents(settled.running, [{ ...chat, runId: 'run-2' }])
    expect(
      detectOrbBotRunEvents(later.running, [
        { ...completed, runId: 'run-2', status: 'dispatch_failed' }
      ]).events.map((event) => [event.runId, event.kind])
    ).toEqual([['run-2', 'failure']])
    expect(
      detectOrbBotRunEvents(started.running, [{ ...completed, quiet: undefined }]).events.map(
        (event) => [event.runId, event.kind]
      )
    ).toEqual([['run-1', 'result']])
  })

  it('announces only runs seen running, never old finished ones', () => {
    const first = detectOrbBotRunEvents(new Map(), [run('a', 'completed'), run('b', 'dispatched')])
    expect(first.events).toEqual([])
    const next = detectOrbBotRunEvents(first.running, [
      run('a', 'completed'),
      run('b', 'completed')
    ])
    expect(next.events.map((event) => [event.runId, event.kind])).toEqual([['b', 'result']])
    expect(detectOrbBotRunEvents(first.running, [run('b', 'dispatch_failed')]).events[0].kind).toBe(
      'failure'
    )
  })
})

describe('bubble priority', () => {
  const event = { runId: 'a', automationId: 'auto', name: 'n', sessionId: null, at: 1 }
  const all: OrbBotBubble[] = [
    { kind: 'suggestion', key: 's', botKey: 'b', suggestionId: 's', text: 't' },
    { kind: 'other', key: 'o', botKey: 'b', uid: 'u' },
    { kind: 'brief', key: 'brief' },
    { kind: 'result', key: 'r', event: { ...event, kind: 'result' } },
    { kind: 'failure', key: 'f', event: { ...event, kind: 'failure' } }
  ]
  it('picks failure, result, brief, other, suggestion in that order and nothing while busy', () => {
    const order: string[] = []
    let rest = all
    for (let i = 0; i < all.length; i++) {
      const next = pickOrbBotBubble(rest, false)
      order.push(next?.kind ?? '')
      rest = rest.filter((bubble) => bubble !== next)
    }
    expect(order).toEqual(['failure', 'result', 'brief', 'other', 'suggestion'])
    expect(pickOrbBotBubble(all, true)).toBeNull()
  })
})

describe('suggestion budget', () => {
  const noon = new Date(2026, 10, 25, 12).getTime()
  it('allows three per local day and never repeats an id', () => {
    let ledger = EMPTY_SUGGESTION_LEDGER
    for (const id of ['a', 'b', 'c']) {
      expect(orbSuggestionAllowed(ledger, id, noon)).toBe(true)
      ledger = recordOrbSuggestionShown(ledger, id, noon)
    }
    expect(orbSuggestionAllowed(ledger, 'd', noon)).toBe(false)
    const tomorrow = noon + 24 * 3_600_000
    expect(orbSuggestionAllowed(ledger, 'd', tomorrow)).toBe(true)
    expect(orbSuggestionAllowed(ledger, 'a', tomorrow)).toBe(false)
  })
})
