import type { AgentChildRowModel } from '../../../../shared/agent-status/presentation/agent-child-row-model'
import type { Bot } from '../../../../shared/bot-types'
import type { BotChatTreeRead } from '../../../../shared/bots/bot-chat-tree'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import { findAgentHubBotWorkerChat, isAgentHubBotChatSession } from './agent-hub-bot-chat-claims'
import { agentHubTurnSince } from './agent-hub-lists'
import { activeAgentHubChildren, type AgentHubLineage } from './agent-hub-lineage'
import type { AgentHubRowBot } from './agent-hub-terminal-tree'

/** One bot's chat tree and automation runs in progress, as its host reports them. */
export type AgentHubRunningBotWork = BotChatTreeRead & {
  bot: Bot
  runs: readonly AgentHubRunningBotRun[]
}

export type AgentHubRunningBotRun = {
  key: string
  bot: Bot
  title: string
  at: number
  sessionId: string | null
}

export type AgentHubRunningNode = {
  thread: AgentPaneThread
  /** False: an idle parent, listed only for what runs under it. */
  running: boolean
  /** A bot's work that runs in a project workspace. */
  outsideBot: boolean
  workers: AgentHubRunningNode[]
  subagents: readonly AgentChildRowModel[]
  /** When the longest-running thing at or under this row began. */
  since: number
}

type AgentHubRunningCardBase = {
  key: string
  nodes: AgentHubRunningNode[]
  /** Running agents on the card, at any depth; a bot's automation runs count too. */
  running: number
  subagents: number
  since: number
  /** The longest-running item, for the folded card's one-line preview. */
  longest: { thread: AgentPaneThread } | { run: AgentHubRunningBotRun } | null
}

export type AgentHubRunningProjectCard = AgentHubRunningCardBase
export type AgentHubRunningBotCard = AgentHubRunningCardBase & {
  bot: Bot
  runs: AgentHubRunningBotRun[]
  chats: number
  workers: number
}

export type AgentHubRunningModel = {
  projects: AgentHubRunningProjectCard[]
  bots: AgentHubRunningBotCard[]
}

export type AgentHubRunningModelInput = {
  /** The Running count's threads. */
  working: readonly AgentPaneThread[]
  lineage: AgentHubLineage
  botOf: ((worktree: AgentPaneThread['worktree']) => AgentHubRowBot | null) | undefined
  botWork: readonly AgentHubRunningBotWork[]
  /** The chat session a thread's tab shows, when it is a chat. */
  sessionOf: (thread: AgentPaneThread) => string | null
}

const botKeyOf = (bot: Bot): string => `${bot.hostId}:${bot.id}`

type Claim = { bot: Bot; parent: string | null; paneMatch: boolean }

/** Which bot chat started a thread, from the chat trees; its parent is that chat's own pane. */
function botClaims(input: AgentHubRunningModelInput): ReadonlyMap<string, Claim> {
  const { lineage, botOf, botWork, sessionOf } = input
  const claims = new Map<string, Claim>()
  if (botWork.length === 0) {
    return claims
  }
  const sessions = lineage.threads.map((thread) => [thread, sessionOf(thread)] as const)
  for (const thread of lineage.threads) {
    const own = botOf?.(thread.worktree)
    if (own?.home) {
      continue
    }
    const pane = {
      paneKey: thread.paneKey,
      worktreeId: thread.worktree.id,
      hostId: thread.worktree.hostId ?? LOCAL_EXECUTION_HOST_ID
    }
    for (const work of botWork) {
      const matched = findAgentHubBotWorkerChat(work.chats, pane, work.bot.hostId)
      const chat =
        matched ??
        (own && botKeyOf(own.bot) === botKeyOf(work.bot)
          ? work.chats.find((entry) => entry.chatId === work.workspaceChats[thread.worktree.id])
          : undefined)
      if (!chat) {
        continue
      }
      const parent = sessions.find(
        ([other, session]) =>
          other.paneKey !== thread.paneKey &&
          (isAgentHubBotChatSession(chat, session) || chat.run?.paneKey === other.paneKey)
      )
      claims.set(thread.paneKey, {
        bot: work.bot,
        parent: parent?.[0].paneKey ?? null,
        paneMatch: matched !== null
      })
      break
    }
  }
  return claims
}

/** Parent and bot of each pane: orchestration lineage first, the bot's chat tree where it stops. */
function attribute(input: AgentHubRunningModelInput): {
  parentOf: (key: string) => string | null
  botFor: (key: string) => Bot | null
} {
  const { lineage, botOf } = input
  const threads = new Map(lineage.threads.map((thread) => [thread.paneKey, thread]))
  const claims = botClaims(input)
  const resolved = new Map<string, { parent: string | null; bot: Bot | null }>()
  const resolving = new Set<string>()
  const resolve = (key: string): { parent: string | null; bot: Bot | null } => {
    const known = resolved.get(key)
    if (known) {
      return known
    }
    if (resolving.has(key)) {
      return { parent: null, bot: null }
    }
    resolving.add(key)
    const claim = claims.get(key)
    const listed = lineage.parentOf.get(key)
    let parent = listed && threads.has(listed) ? listed : null
    const inherited = parent ? resolve(parent).bot : null
    // A workspace's chat is a guess: a known parent outranks it, a named worker pane does not.
    if (claim && (!parent || (claim.paneMatch && inherited?.id !== claim.bot.id))) {
      parent = claim.parent
    }
    const thread = threads.get(key)
    const bot =
      claim?.bot ??
      (parent ? resolve(parent).bot : null) ??
      (thread ? (botOf?.(thread.worktree)?.bot ?? null) : null)
    const result = { parent, bot }
    resolved.set(key, result)
    resolving.delete(key)
    return result
  }
  return {
    parentOf: (key) => resolve(key).parent,
    botFor: (key) => resolve(key).bot
  }
}

const bySince = (a: { since: number }, b: { since: number }): number => a.since - b.since

function walk(nodes: readonly AgentHubRunningNode[]): AgentHubRunningNode[] {
  return nodes.flatMap((node) => [node, ...walk(node.workers)])
}

function cardFacts(
  nodes: AgentHubRunningNode[],
  runs: readonly AgentHubRunningBotRun[]
): Omit<AgentHubRunningCardBase, 'key'> {
  const all = walk(nodes)
  const running = all.filter((node) => node.running)
  const longestThread = [...running].sort(
    (a, b) => agentHubTurnSince(a.thread) - agentHubTurnSince(b.thread)
  )[0]?.thread
  const longestRun = [...runs].sort((a, b) => a.at - b.at)[0]
  const longest =
    longestRun && (!longestThread || longestRun.at < agentHubTurnSince(longestThread))
      ? { run: longestRun }
      : (longestThread ?? nodes[0]?.thread)
        ? { thread: longestThread ?? nodes[0].thread }
        : null
  return {
    nodes,
    running: running.length + runs.length,
    subagents: all.reduce((sum, node) => sum + node.subagents.length, 0),
    since: Math.min(...nodes.map((node) => node.since), ...runs.map((run) => run.at)),
    longest
  }
}

/** The Running tab: every running agent and the parents waiting on one, per project and per bot. */
export function buildAgentHubRunningModel(input: AgentHubRunningModelInput): AgentHubRunningModel {
  const { working, lineage, botOf, botWork } = input
  const threads = new Map(
    [...lineage.threads, ...working].map((thread) => [thread.paneKey, thread])
  )
  const running = new Set(working.map((thread) => thread.paneKey))
  const subagentsOf = (key: string): readonly AgentChildRowModel[] =>
    activeAgentHubChildren(lineage.childrenOf(key)).subagents
  const { parentOf, botFor } = attribute(input)

  const listed = new Set<string>()
  for (const [key] of threads) {
    if (!running.has(key) && subagentsOf(key).length === 0) {
      continue
    }
    let next: string | null = key
    while (next && threads.has(next) && !listed.has(next)) {
      listed.add(next)
      next = parentOf(next)
    }
  }
  const childKeys = new Map<string, string[]>()
  const roots: string[] = []
  for (const key of listed) {
    const parent = parentOf(key)
    // A bot's work under a parent that is not that bot's moves to the bot's card.
    if (parent && listed.has(parent) && botFor(parent)?.id === botFor(key)?.id) {
      childKeys.set(parent, [...(childKeys.get(parent) ?? []), key])
    } else {
      roots.push(key)
    }
  }

  const seen = new Set<string>()
  const build = (key: string): AgentHubRunningNode | null => {
    const thread = threads.get(key)
    if (!thread || seen.has(key)) {
      return null
    }
    seen.add(key)
    const workers = (childKeys.get(key) ?? []).flatMap((child) => build(child) ?? []).sort(bySince)
    const subagents = subagentsOf(key)
    const isRunning = running.has(key)
    if (!isRunning && workers.length === 0 && subagents.length === 0) {
      return null
    }
    const since = Math.min(
      ...(isRunning ? [agentHubTurnSince(thread)] : []),
      ...workers.map((worker) => worker.since),
      ...subagents.flatMap((row) => (row.firstObservedAt > 0 ? [row.firstObservedAt] : []))
    )
    return {
      thread,
      running: isRunning,
      outsideBot: botFor(key) !== null && botOf?.(thread.worktree)?.bot.id !== botFor(key)?.id,
      workers,
      subagents,
      since: Number.isFinite(since) ? since : agentHubTurnSince(thread)
    }
  }
  // Parents that form a loop have no root; they are listed from wherever the walk reaches them.
  const nodes = [...roots, ...listed].flatMap((key) => build(key) ?? [])

  const projects = new Map<string, AgentHubRunningNode[]>()
  const bots = new Map<string, { bot: Bot; nodes: AgentHubRunningNode[] }>()
  for (const node of nodes) {
    const bot = botFor(node.thread.paneKey)
    if (!bot) {
      const key = node.thread.worktree.repoId
      projects.set(key, [...(projects.get(key) ?? []), node])
      continue
    }
    const entry = bots.get(botKeyOf(bot)) ?? { bot, nodes: [] }
    entry.nodes.push(node)
    bots.set(botKeyOf(bot), entry)
  }
  for (const { bot, runs } of botWork) {
    if (runs.length > 0 && !bots.has(botKeyOf(bot))) {
      bots.set(botKeyOf(bot), { bot, nodes: [] })
    }
  }

  return {
    projects: [...projects]
      .map(([repoId, entries]) => ({
        key: `running:project:${repoId}`,
        ...cardFacts(entries.sort(bySince), [])
      }))
      .sort(bySince),
    bots: [...bots]
      .map(([key, { bot, nodes: entries }]) => {
        const runs = [...(botWork.find((work) => botKeyOf(work.bot) === key)?.runs ?? [])]
        const all = walk(entries)
        const chats = all.filter((node) => botOf?.(node.thread.worktree)?.home).length
        return {
          key: `running:bot:${key}`,
          bot,
          runs,
          chats,
          workers: all.length - chats,
          ...cardFacts(entries.sort(bySince), runs)
        }
      })
      .sort(bySince)
  }
}
