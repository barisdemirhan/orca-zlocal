import { describe, expect, it } from 'vitest'
import type { Bot } from '../../../../shared/bot-types'
import type { BotChatTreeChat } from '../../../../shared/bots/bot-chat-tree'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import {
  PANE_KEY,
  PANE_KEY_2,
  PANE_KEY_3,
  makeRepo,
  makeTabWithIds,
  makeWorktreeWithId
} from './agent-hub-activity-test-fixtures'
import { agentHubThreadsFor } from './agent-hub-test-fixtures'
import { buildAgentHubLineage } from './agent-hub-lineage'
import { buildAgentHubRunningModel, type AgentHubRunningNode } from './agent-hub-running-model'

const NOW = 1_700_000_000_000

const shape = (nodes: readonly AgentHubRunningNode[]): unknown[] =>
  nodes.map((node) => [node.thread.paneKey, node.running, shape(node.workers)])

describe('buildAgentHubRunningModel', () => {
  it('keeps a running worker nested under its idle parent', () => {
    const threads = agentHubThreadsFor([
      { paneKey: PANE_KEY, state: 'done', at: NOW - 60_000 },
      { paneKey: PANE_KEY_2, state: 'working', at: NOW - 30_000, parentPaneKey: PANE_KEY }
    ])
    const model = buildAgentHubRunningModel({
      working: threads.filter((thread) => thread.paneKey === PANE_KEY_2),
      lineage: buildAgentHubLineage(threads, NOW),
      botOf: undefined,
      botWork: [],
      sessionOf: () => null
    })
    expect(model.projects).toHaveLength(1)
    expect(model.projects[0]?.running).toBe(1)
    expect(shape(model.projects[0]?.nodes ?? [])).toEqual([
      [PANE_KEY, false, [[PANE_KEY_2, true, []]]]
    ])
  })

  it("lists a bot chat's worker from a project workspace on the bot's card, under that chat", () => {
    const home = makeWorktreeWithId('wt-home', makeRepo().id, 'main')
    const project = makeWorktreeWithId('wt-project', makeRepo().id, 'fix/specs')
    const spawned = agentHubThreadsFor(
      [PANE_KEY, PANE_KEY_2, PANE_KEY_3].map((paneKey) => ({
        paneKey,
        state: 'working',
        at: NOW - 30_000
      }))
    )
    const threads = [PANE_KEY, PANE_KEY_2, PANE_KEY_3].map((paneKey): AgentPaneThread => {
      const thread = spawned.find((entry) => entry.paneKey === paneKey)!
      const worktree = paneKey === PANE_KEY ? home : project
      return { ...thread, worktree, tab: makeTabWithIds(thread.tab.id, worktree.id) }
    })
    const chat = {
      chatId: 'session-home',
      title: 'Home',
      origin: 'home',
      running: [{ key: 'w1', title: 'Specs', state: 'working', paneKey: PANE_KEY_2 }],
      finished: []
    } as unknown as BotChatTreeChat
    const bot = { id: 'scotty', hostId: 'local', name: 'Scotty' } as unknown as Bot
    const model = buildAgentHubRunningModel({
      working: threads,
      lineage: buildAgentHubLineage(threads, NOW),
      botOf: (worktree) => (worktree.id === home.id ? { bot, home: true } : null),
      botWork: [{ bot, chats: [chat], workspaceChats: {}, runs: [] }],
      sessionOf: (thread) => (thread.paneKey === PANE_KEY ? 'session-home' : null)
    })
    expect(shape(model.bots[0]?.nodes ?? [])).toEqual([[PANE_KEY, true, [[PANE_KEY_2, true, []]]]])
    // The other agent in that workspace is nobody's worker and stays with the project.
    expect(shape(model.projects[0]?.nodes ?? [])).toEqual([[PANE_KEY_3, true, []]])
  })
})
