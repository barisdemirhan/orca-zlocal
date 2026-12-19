import type { Bot } from '../../../../shared/bot-types'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import type { AgentHubInboxItem, AgentHubInboxModel } from './agent-hub-inbox-model'
import { agentHubIndicatorKind, agentHubStateSince } from './agent-hub-lists'
import type { AgentHubGroupNode, AgentHubTerminalRow } from './agent-hub-terminal-tree'

/** The list layout's sections, top to bottom. */
export type AgentHubListSectionId = 'ask' | 'work' | 'wait' | 'sleep'

export const AGENT_HUB_LIST_SECTIONS: readonly AgentHubListSectionId[] = [
  'ask',
  'work',
  'wait',
  'sleep'
]

export type AgentHubListRow = {
  /** The terminal row's key, or `entry:<id>` for an ask with no terminal of its own (bot items, requests). */
  key: string
  section: AgentHubListSectionId
  terminal: AgentHubTerminalRow | null
  thread: AgentPaneThread | null
  /** The ask the pane answers; null when nothing waits on the owner. */
  entry: AgentHubInboxItem | null
  bot: Bot | null
  shell: boolean
  /** Finished work the owner has not looked at yet: bold, with a green mark. */
  unread: boolean
  /** When the row entered its state; 0 when unknown. */
  since: number
  project: string
  workspace: string | null
}

export type AgentHubListSection = { id: AgentHubListSectionId; rows: AgentHubListRow[] }

type Located = { row: AgentHubTerminalRow; project: string; workspace: string | null }

function terminalRows(tree: readonly AgentHubGroupNode[]): Located[] {
  const out: Located[] = []
  const visit = (row: AgentHubTerminalRow, project: string, workspace: string | null): void => {
    out.push({ row, project, workspace })
    for (const child of row.children) {
      visit(child, project, workspace)
    }
  }
  for (const group of tree) {
    for (const node of group.workspaces) {
      for (const row of node.rows) {
        visit(row, node.projectLabel, node.workspaceLabel)
      }
    }
  }
  return out
}

/** Every ask still open (Later and Hide card leave them out), oldest group first. */
export function agentHubListAsks(inbox: AgentHubInboxModel): AgentHubInboxItem[] {
  return inbox.boxes.flatMap((box) =>
    box.groups.flatMap((group) => group.asks.filter((entry) => !entry.hidden))
  )
}

function entryBot(entry: AgentHubInboxItem): Bot | null {
  const { payload } = entry
  if (entry.bot) {
    return entry.bot
  }
  return 'bot' in payload ? payload.bot : null
}

function entryPaneKey(entry: AgentHubInboxItem): string | null {
  return entry.payload.type === 'thread' ? entry.payload.thread.paneKey : null
}

/**
 * One row per terminal (workers included, so a worker's question reaches the top) plus one per ask
 * that has no terminal. A row lands in the first section that fits: an open ask, sleep, work, the rest.
 */
export function buildAgentHubListSections(input: {
  tree: readonly AgentHubGroupNode[]
  asks: readonly AgentHubInboxItem[]
  /** Panes the hub counts as working, approvals still in their grace period included. */
  workingKeys: ReadonlySet<string>
  isSleeping: (row: AgentHubTerminalRow) => boolean
  includeShells: boolean
}): AgentHubListSection[] {
  const asksByPane = new Map<string, AgentHubInboxItem>()
  const loose: AgentHubInboxItem[] = []
  for (const entry of input.asks) {
    const paneKey = entryPaneKey(entry)
    if (paneKey && !asksByPane.has(paneKey)) {
      asksByPane.set(paneKey, entry)
    } else if (!paneKey) {
      loose.push(entry)
    }
  }
  const sections = new Map<AgentHubListSectionId, AgentHubListRow[]>(
    AGENT_HUB_LIST_SECTIONS.map((id) => [id, []])
  )
  const matched = new Set<string>()
  for (const { row, project, workspace } of terminalRows(input.tree)) {
    const thread = row.thread
    const shell = !thread && !row.idleAgent
    const entry = row.paneKey ? (asksByPane.get(row.paneKey) ?? null) : null
    if (entry && row.paneKey) {
      matched.add(row.paneKey)
    }
    const kind = thread ? agentHubIndicatorKind(thread) : 'idle'
    const section: AgentHubListSectionId = entry
      ? 'ask'
      : input.isSleeping(row)
        ? 'sleep'
        : kind === 'work' || (row.paneKey !== null && input.workingKeys.has(row.paneKey))
          ? 'work'
          : 'wait'
    if (shell && section === 'wait' && !input.includeShells) {
      continue
    }
    sections.get(section)!.push({
      key: row.key,
      section,
      terminal: row,
      thread,
      entry,
      bot: row.bot?.bot ?? (entry ? entryBot(entry) : null),
      shell,
      unread: kind === 'done',
      since: entry?.since ?? (thread ? agentHubStateSince(thread) : 0),
      project,
      workspace
    })
  }
  // A thread ask whose pane the tree does not list (another host's filter, a closed tab) still shows.
  const unmatched = [...asksByPane].flatMap(([paneKey, entry]) =>
    matched.has(paneKey) ? [] : [entry]
  )
  for (const entry of [...loose, ...unmatched]) {
    sections.get('ask')!.push({
      key: `entry:${entry.id}`,
      section: 'ask',
      terminal: null,
      thread: entry.payload.type === 'thread' ? entry.payload.thread : null,
      entry,
      bot: entryBot(entry),
      shell: false,
      unread: false,
      since: entry.since ?? 0,
      project: '',
      workspace: null
    })
  }
  return AGENT_HUB_LIST_SECTIONS.map((id) => ({
    id,
    rows: sections.get(id)!.sort((a, b) => b.since - a.since)
  }))
}
