import { useAppStoreEntry } from '@/store/use-app-store-keys'
import { AGENT_HUB_PEEK_WORKTREE_ID } from '../../../../shared/agent-hub-peek-workspace'
import { isBlankBrowserUrl } from '../../../../shared/browser/browser-blank-page'
import {
  agentHubPeekPageItem,
  agentHubPeekPageTitle,
  isAgentHubPeekPageMoved
} from './agent-hub-peek-page-navigation'
import {
  agentHubPeekTabItem,
  useAgentHubPeekTabPage,
  type AgentHubPeekItem,
  type AgentHubPeekTab
} from './agent-hub-peek-store'

export type AgentHubPeekLiveTab = {
  /** What the tab shows now: once its page moved on, the ways out lead to the new address. */
  item: AgentHubPeekItem
  /** The page's own title, for the tab strip. */
  label: string
  faviconUrl: string | null
  loading: boolean
}

export function useAgentHubPeekLiveTab(tab: AgentHubPeekTab): AgentHubPeekLiveTab {
  const opened = agentHubPeekTabItem(tab)
  const page = useAgentHubPeekTabPage(tab.id)
  const browserTabs = useAppStoreEntry('browserTabsByWorktree', AGENT_HUB_PEEK_WORKTREE_ID)
  const live = page ? browserTabs?.find((entry) => entry.id === page.browserTabId) : undefined
  if (!page || !live || isBlankBrowserUrl(live.url)) {
    return { item: opened, label: opened.title, faviconUrl: null, loading: false }
  }
  // Before a page names itself its title is only its address, which the item words better.
  const named = live.title && live.title !== live.url ? live.title : null
  const moved = isAgentHubPeekPageMoved(page.openedUrl, live.url)
    ? agentHubPeekPageItem(opened, live.url)
    : null
  return {
    item: moved ? { ...moved, title: named ?? moved.title } : opened,
    label: named ?? (moved ? agentHubPeekPageTitle(live.url) : opened.title),
    faviconUrl: live.faviconUrl,
    loading: live.loading
  }
}
