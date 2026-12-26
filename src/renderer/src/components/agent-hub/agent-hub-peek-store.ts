import { useSyncExternalStore } from 'react'
import type { ExecutionHostId } from '../../../../shared/execution-host/execution-host'
import type { RuntimeFileReadArgs } from '@/runtime/files/runtime-file-client-types'

/** The paired server that owns a peeked file, or null for local and SSH reads. */
export function peekReadRuntimeEnvironmentId(
  readContext: RuntimeFileReadArgs | undefined
): string | null {
  return readContext?.target.kind === 'environment' ? readContext.target.environmentId : null
}

export type AgentHubPeekContent =
  | {
      kind: 'web'
      url: string
      hostId: ExecutionHostId
      /** The host whose browser route the page takes when that differs from `hostId`. */
      routeHostId?: ExecutionHostId
      routingWorktreeId?: string
      /** A host's private name: it opens only when this device resolves it to that machine. */
      resolveNameHere?: boolean
    }
  | {
      kind: 'image' | 'pdf' | 'media' | 'markdown' | 'csv' | 'mermaid' | 'notebook' | 'text'
      filePath: string
      connectionId: string | null
      readContext?: RuntimeFileReadArgs
      initialAnchor?: string | null
      line?: number | null
      column?: number | null
    }

/** One thing to look at, with the ways out the place it was found offers. */
export type AgentHubPeekItem = {
  /** Agent-opened previews leave keyboard input with its current owner. */
  preserveKeyboardFocus?: boolean
  fromOrb?: boolean
  content: AgentHubPeekContent
  worktreeId: string
  title: string
  /** The full URL or path, shown under the title. */
  location: string
  /** The mirror window it was clicked in, if any. */
  mirrorKey: string | null
  /** Opens it the way Orca would have without Peek (a workspace tab or the editor). */
  openInWorkspace: () => void
  /** The system browser for a page, the default app for a file. */
  openExternally: (() => void) | null
}

/** One Peek tab: what it shows and the steps back from it. */
export type AgentHubPeekTab = {
  id: string
  history: readonly AgentHubPeekItem[]
  index: number
}

/** The browser tab a Peek tab's page lives in, and the address it was opened with. */
export type AgentHubPeekTabPage = { browserTabId: string; openedUrl: string }

type AgentHubPeekState = { tabs: readonly AgentHubPeekTab[]; activeId: string } | null

const NO_TABS: readonly AgentHubPeekTab[] = []

let state: AgentHubPeekState = null
let tabCount = 0
let pages: ReadonlyMap<string, AgentHubPeekTabPage> = new Map()
const listeners = new Set<() => void>()
let hosts = 0

/** Peek opens only while something can show it (the hub is mounted, not in Settings). */
export function registerAgentHubPeekHost(): () => void {
  hosts += 1
  return () => {
    hosts -= 1
  }
}

export function isAgentHubPeekHostMounted(): boolean {
  return hosts > 0
}

function notify(): void {
  listeners.forEach((listener) => listener())
}

function commit(next: AgentHubPeekState): void {
  state = next
  notify()
}

function commitTab(tab: AgentHubPeekTab): void {
  if (state) {
    commit({ ...state, tabs: state.tabs.map((entry) => (entry.id === tab.id ? tab : entry)) })
  }
}

export function agentHubPeekTabItem(tab: AgentHubPeekTab): AgentHubPeekItem {
  return tab.history[tab.index]!
}

/** A new item replaces what the shown tab holds and the old one stays a step back. */
export function openAgentHubPeek(item: AgentHubPeekItem): void {
  const tab = readAgentHubPeek()
  if (!tab) {
    openAgentHubPeekTab(item)
    return
  }
  const kept = tab.history.slice(0, tab.index + 1)
  // Why: one click can reach two link handlers; the same thing again is not a step forward.
  if (kept.at(-1)?.location === item.location) {
    kept.pop()
  }
  commitTab({ ...tab, history: [...kept, item], index: kept.length })
}

/** Opens beside the shown tab and shows it; the others stay loaded. */
export function openAgentHubPeekTab(item: AgentHubPeekItem): void {
  tabCount += 1
  const tab = { id: `peek-tab-${tabCount}`, history: [item], index: 0 }
  const tabs = [...(state?.tabs ?? NO_TABS)]
  tabs.splice(tabs.findIndex((entry) => entry.id === state?.activeId) + 1, 0, tab)
  commit({ tabs, activeId: tab.id })
}

export function activateAgentHubPeekTab(id: string): void {
  if (state && state.activeId !== id && state.tabs.some((tab) => tab.id === id)) {
    commit({ ...state, activeId: id })
  }
}

/** Closing the last tab closes Peek. */
export function closeAgentHubPeekTab(id: string): void {
  const index = state?.tabs.findIndex((tab) => tab.id === id) ?? -1
  if (!state || index === -1) {
    return
  }
  const tabs = state.tabs.filter((tab) => tab.id !== id)
  const next = tabs[Math.min(index, tabs.length - 1)]
  commit(next ? { tabs, activeId: state.activeId === id ? next.id : state.activeId } : null)
}

export function goBackAgentHubPeek(): void {
  const tab = readAgentHubPeek()
  if (tab && tab.index > 0) {
    commitTab({ ...tab, index: tab.index - 1 })
  }
}

export function closeAgentHubPeek(): void {
  if (state) {
    commit(null)
  }
}

/** The shown tab. */
export function readAgentHubPeek(): AgentHubPeekTab | null {
  return state?.tabs.find((tab) => tab.id === state?.activeId) ?? null
}

export function readAgentHubPeekTabs(): readonly AgentHubPeekTab[] {
  return state?.tabs ?? NO_TABS
}

export function setAgentHubPeekTabPage(tabId: string, page: AgentHubPeekTabPage | null): void {
  const next = new Map(pages)
  if (page) {
    next.set(tabId, page)
  } else {
    next.delete(tabId)
  }
  pages = next
  notify()
}

export function readAgentHubPeekTabPage(tabId: string): AgentHubPeekTabPage | null {
  return pages.get(tabId) ?? null
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAgentHubPeek(): AgentHubPeekTab | null {
  return useSyncExternalStore(subscribe, readAgentHubPeek)
}

export function useAgentHubPeekTabs(): readonly AgentHubPeekTab[] {
  return useSyncExternalStore(subscribe, readAgentHubPeekTabs)
}

export function useAgentHubPeekTabPage(tabId: string): AgentHubPeekTabPage | null {
  return useSyncExternalStore(subscribe, () => readAgentHubPeekTabPage(tabId))
}
