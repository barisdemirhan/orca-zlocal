import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { openWorkspaceBrowserTab } from '@/lib/browser/workspace/workspace-browser-tab-open'
import { ORCA_BROWSER_BLANK_URL } from '../../../../shared/browser/browser-blank-page'
import { agentHubPeekBrowserRoute } from './agent-hub-peek-browser-route'
import { agentHubPeekFileSource } from './agent-hub-peek-markdown-links'
import { agentHubPeekPageItem } from './agent-hub-peek-page-navigation'
import {
  activateAgentHubPeekTab,
  agentHubPeekTabItem,
  closeAgentHubPeekTab,
  openAgentHubPeekTab,
  readAgentHubPeek,
  readAgentHubPeekTabPage,
  readAgentHubPeekTabs,
  type AgentHubPeekItem
} from './agent-hub-peek-store'

/** A page for `url` that loads through the same host as `item`, or null when Peek cannot. */
function webItemBeside(item: AgentHubPeekItem, url: string): AgentHubPeekItem | null {
  if (item.content.kind === 'web') {
    return agentHubPeekPageItem(item, url)
  }
  const content = agentHubPeekBrowserRoute(url, agentHubPeekFileSource(item, item.content))
  return content ? agentHubPeekPageItem({ ...item, content }, url) : null
}

function refuse(): void {
  toast.error(translate('agentHub.peek.unavailable', 'This link could not be opened.'))
}

export function openBlankAgentHubPeekTab(): void {
  const tab = readAgentHubPeek()
  if (!tab) {
    return
  }
  const item = webItemBeside(agentHubPeekTabItem(tab), ORCA_BROWSER_BLANK_URL)
  if (!item || item.content.kind !== 'web') {
    refuse()
    return
  }
  // The name check belongs to the page it was made for, not to one still to be typed.
  const { resolveNameHere: _resolveNameHere, ...content } = item.content
  openAgentHubPeekTab({
    ...item,
    content,
    title: translate('agentHub.peek.newTab', 'New tab'),
    location: 'about:blank',
    // The user asked for this one, even beside a page an agent opened.
    preserveKeyboardFocus: false,
    openInWorkspace: () => {
      void openWorkspaceBrowserTab({
        workspaceId: item.worktreeId,
        url: ORCA_BROWSER_BLANK_URL,
        intent: { kind: 'url' }
      }).catch(refuse)
    },
    openExternally: null
  })
}

/** A link a Peek page opened in a new tab or window. */
export function openAgentHubPeekPopup(url: string): void {
  const shown = readAgentHubPeek()
  const web = (shown ? [shown, ...readAgentHubPeekTabs()] : [])
    .map(agentHubPeekTabItem)
    .find((item) => item.content.kind === 'web')
  const next = web ? agentHubPeekPageItem(web, url) : null
  if (next) {
    openAgentHubPeekTab(next)
  }
}

export function cycleAgentHubPeekTab(step: 1 | -1): boolean {
  const tabs = readAgentHubPeekTabs()
  const index = tabs.findIndex((tab) => tab.id === readAgentHubPeek()?.id)
  if (tabs.length < 2 || index === -1) {
    return false
  }
  activateAgentHubPeekTab(tabs[(index + step + tabs.length) % tabs.length]!.id)
  return true
}

/** Whether keys go to Peek; a page inside it holds focus through its webview element. */
export function isAgentHubPeekFocused(
  target: EventTarget | null = document.activeElement
): boolean {
  return target instanceof Element && target.closest('[data-agent-hub-peek]') !== null
}

/**
 * The close-tab chord, when it was meant for Peek: `sourceId` is the page main took it from.
 * Closing that page as a workspace tab would look like a cleanup, and Peek would reopen it.
 */
export function closeAgentHubPeekTabFromShortcut(sourceId?: string | null): boolean {
  const shown = readAgentHubPeek()
  if (!shown) {
    return false
  }
  if (!sourceId) {
    if (!isAgentHubPeekFocused()) {
      return false
    }
    closeAgentHubPeekTab(shown.id)
    return true
  }
  const { browserPagesByWorkspace } = useAppStore.getState()
  const owner = readAgentHubPeekTabs().find((tab) => {
    const page = readAgentHubPeekTabPage(tab.id)
    return (
      page !== null &&
      (page.browserTabId === sourceId ||
        browserPagesByWorkspace[page.browserTabId]?.some((entry) => entry.id === sourceId))
    )
  })
  if (!owner) {
    return false
  }
  closeAgentHubPeekTab(owner.id)
  return true
}

const LEFT_TAB_FOCUS_MS = 3_000
const LEFT_TAB_FOCUS_CHECK_MS = 50

/** Opens a tab in the workspace; with others left, keys stay in Peek, not behind its shade. */
export function leaveAgentHubPeekTab(tabId: string, action: () => void): void {
  closeAgentHubPeekTab(tabId)
  if (readAgentHubPeek()) {
    // Why polled: a webview's guest takes focus again after its focus event was answered.
    const check = setInterval(() => {
      const focused = document.activeElement
      if (!readAgentHubPeek()) {
        stop()
      } else if (!isAgentHubPeekFocused(focused) && !focused?.closest('[role="dialog"]')) {
        document.querySelector<HTMLElement>('[data-agent-hub-peek]')?.focus({ preventScroll: true })
      }
    }, LEFT_TAB_FOCUS_CHECK_MS)
    const stop = (): void => {
      clearInterval(check)
      clearTimeout(expiry)
      document.removeEventListener('pointerdown', stop, true)
    }
    const expiry = setTimeout(stop, LEFT_TAB_FOCUS_MS)
    // Why: a press says where the user wants the keys.
    document.addEventListener('pointerdown', stop, true)
  }
  action()
}
