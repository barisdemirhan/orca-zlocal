import { describe, expect, it } from 'vitest'
import type { AgentHubInboxItem, AgentHubInboxItemGroup } from './agent-hub-inbox-model'
import {
  buildAgentHubInboxCards,
  openAgentHubInboxCards,
  visibleAgentHubInboxKeys,
  type AgentHubInboxCardInputs
} from './agent-hub-inbox-sender-cards'

function entry(id: string, kind: 'ask' | 'fail' | 'result', since: number): AgentHubInboxItem {
  return { id, kind, since } as AgentHubInboxItem
}

function group(
  sender: string,
  side: 'bots' | 'agents',
  entries: AgentHubInboxItem[]
): AgentHubInboxItemGroup {
  const of = (kind: string): AgentHubInboxItem[] => entries.filter((item) => item.kind === kind)
  return {
    key: `${side}:${sender}`,
    side,
    asks: of('ask'),
    fails: of('fail'),
    results: of('result'),
    suggestions: []
  }
}

const inputs: AgentHubInboxCardInputs = {
  mode: 'needs-you',
  within: 'longest',
  projectOf: () => null,
  placeOf: (item) => {
    const chat = item.id.split('-')[0]!
    return { key: chat, origin: 'side', title: chat, workerName: null }
  }
}

describe('Agent Hub inbox sender cards', () => {
  it('walks card headers and only the open cards’ rows, in listed order', () => {
    const cards = buildAgentHubInboxCards(
      [
        group('zed', 'bots', [
          entry('x-1', 'ask', 1),
          entry('y-1', 'ask', 2),
          entry('x-2', 'ask', 3)
        ]),
        group('amy', 'bots', [entry('z-1', 'ask', 4)])
      ],
      inputs
    )
    const open = openAgentHubInboxCards(cards, new Map(), null)

    expect(visibleAgentHubInboxKeys(cards, open)).toEqual([
      'card:bots:zed',
      'x-1',
      'x-2',
      'y-1',
      'card:bots:amy'
    ])
    expect([...openAgentHubInboxCards(cards, new Map([['bots:zed', false]]), 'z-1')]).toEqual([
      'bots:amy'
    ])
  })

  it('merges a project’s agents into one card with failures first', () => {
    const [card] = buildAgentHubInboxCards(
      [
        group('a', 'agents', [entry('a-ok', 'result', 30), entry('a-old-fail', 'fail', 10)]),
        group('b', 'agents', [entry('b-fail', 'fail', 20)])
      ],
      {
        ...inputs,
        mode: 'results',
        projectOf: () => ({ key: 'repo', label: 'Repo', hostId: 'local', hostChip: null })
      }
    )

    expect(card!.rows.map((row) => row.entry.id)).toEqual(['b-fail', 'a-old-fail', 'a-ok'])
    expect(card!.failed).toBe(2)
    expect(card!.oldest.entry.id).toBe('a-old-fail')
  })
})
