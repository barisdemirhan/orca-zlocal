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
