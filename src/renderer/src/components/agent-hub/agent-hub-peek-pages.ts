import { useAppStore } from '@/store'
import { destroyWorkspaceWebviews } from '@/store/slices/browser/cleanup/browser-webview-cleanup'
import {
  afterPendingEntityTabs,
  isEntityOpenPending
} from '@/runtime/workspace-layout/intents/layout-owner-pending-tabs'
import { AGENT_HUB_PEEK_WORKTREE_ID } from '../../../../shared/agent-hub-peek-workspace'

/** Pages Peek itself opened, until they are gone; any other tab here was opened by a page. */
const peekOpenedPages = new Set<string>()

export function hasAgentHubPeekPage(tabId: string): boolean {
  return Boolean(
    useAppStore
      .getState()
      .browserTabsByWorktree[AGENT_HUB_PEEK_WORKTREE_ID]?.some((tab) => tab.id === tabId)
  )
}

export function isAgentHubPeekOpenedPage(tabId: string): boolean {
  return peekOpenedPages.has(tabId)
}

let creating = false

/** Creation notifies subscribers before the caller knows its page's id; popups wait it out. */
export function createAgentHubPeekPage(create: () => void): void {
  creating = true
  try {
    create()
  } finally {
    creating = false
  }
}

function peekPageUrl(tabId: string): string | null {
  const state = useAppStore.getState()
  const tab = state.browserTabsByWorktree[AGENT_HUB_PEEK_WORKTREE_ID]?.find(
    (entry) => entry.id === tabId
  )
  const page = state.browserPagesByWorkspace[tabId]?.find(
    (entry) => entry.id === (tab?.activePageId ?? tabId)
  )
  return page?.url ?? null
}

/** A page's new tab lands in Peek's own (unrendered) workspace, where it would go unseen. */
export function watchAgentHubPeekPopups(onOpenPage: (url: string) => void): () => void {
  // Why: a late frame from main can draw a popup again after it was closed here.
  const moved = new Set<string>()
  return useAppStore.subscribe((state, previous) => {
    const tabs = state.browserTabsByWorktree[AGENT_HUB_PEEK_WORKTREE_ID]
    if (creating || tabs === previous.browserTabsByWorktree[AGENT_HUB_PEEK_WORKTREE_ID]) {
      return
    }
    for (const tab of tabs ?? []) {
      if (isAgentHubPeekOpenedPage(tab.id)) {
        continue
      }
      const opened = peekPageUrl(tab.id)
      closeAgentHubPeekBrowserTab(tab.id)
      if (opened && opened !== 'about:blank' && !moved.has(tab.id)) {
        moved.add(tab.id)
        onOpenPage(opened)
      }
    }
  })
}

/** Main draws the page later, or refuses it: `answered` runs once it did either. */
export function trackAgentHubPeekPage(tabId: string, answered: () => void): void {
  peekOpenedPages.add(tabId)
  afterPendingEntityTabs(AGENT_HUB_PEEK_WORKTREE_ID, tabId, answered)
}

export function closeAgentHubPeekBrowserTab(tabId: string): void {
  // Why: a page main is still opening has nothing to close yet, and would be drawn after we left it.
  if (isEntityOpenPending(AGENT_HUB_PEEK_WORKTREE_ID, tabId)) {
    afterPendingEntityTabs(AGENT_HUB_PEEK_WORKTREE_ID, tabId, () =>
      closeAgentHubPeekBrowserTab(tabId)
    )
    return
  }
  const state = useAppStore.getState()
  state.closeBrowserTab(tabId, { reason: 'cleanup' })
  destroyWorkspaceWebviews(state.browserPagesByWorkspace, tabId)
  afterPendingEntityTabs(AGENT_HUB_PEEK_WORKTREE_ID, tabId, () => {
    if (!hasAgentHubPeekPage(tabId)) {
      peekOpenedPages.delete(tabId)
    }
  })
  // Why: the purge also retires the open of the page that replaces this one.
  const opening = [...peekOpenedPages].some((id) =>
    isEntityOpenPending(AGENT_HUB_PEEK_WORKTREE_ID, id)
  )
  if (
    !opening &&
    !useAppStore.getState().browserTabsByWorktree[AGENT_HUB_PEEK_WORKTREE_ID]?.length
  ) {
    useAppStore.getState().purgeWorktreeTerminalState([AGENT_HUB_PEEK_WORKTREE_ID])
  }
}

/** Retires private pages restored from a previous renderer session. */
export function closeLeftoverAgentHubPeekPages(): void {
  for (const tab of useAppStore.getState().browserTabsByWorktree[AGENT_HUB_PEEK_WORKTREE_ID] ??
    []) {
    closeAgentHubPeekBrowserTab(tab.id)
  }
  useAppStore.getState().purgeWorktreeTerminalState([AGENT_HUB_PEEK_WORKTREE_ID])
}
