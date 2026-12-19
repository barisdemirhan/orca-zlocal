import { useAppStore } from '@/store'
import { translate } from '@/i18n/i18n'
import { Button } from '../ui/button'
import { FLOATING_TERMINAL_WORKTREE_ID } from '../../../../shared/workspace/identity/floating-workspace-id'
import { isStructuredTab } from '../../../../shared/agent-session/view/structured-agent-session-tab'
import {
  activeAgentHubMirrorTab,
  agentHubMirrorWindowShowingTab
} from './agent-hub-mirror-membership'
import { useAgentHubMirrors } from './agent-hub-mirror-store'
import { releaseAgentHubMirrorShownTarget } from './agent-hub-mirror-viewing'
import { AgentHubOrbBorrowedChat } from './AgentHubOrbBorrowedChat'

/** Stands in for the group's active tab while an open mirror window shows it. */
export function AgentHubShownInMirror({
  worktreeId,
  tabId
}: {
  worktreeId: string
  /** The group's active tab. */
  tabId?: string
}): React.JSX.Element | null {
  const enabled = useAppStore((state) => state.settings?.experimentalAgentHub === true)
  // A mirror names a terminal by its terminal tab and a chat by its own tab.
  const sourceTabId = useAppStore((state) => {
    const tab = state.unifiedTabsByWorktree[worktreeId]?.find((item) => item.id === tabId)
    if (tab?.contentType === 'terminal') {
      return tab.entityId
    }
    return tab && isStructuredTab(tab) ? tab.id : null
  })
  const { windows } = useAgentHubMirrors()
  if (!enabled) {
    return null
  }
  // The floating panel keeps drawing its own terminals; its mirrors show a preview.
  const window =
    sourceTabId && worktreeId !== FLOATING_TERMINAL_WORKTREE_ID
      ? agentHubMirrorWindowShowingTab(windows, worktreeId, sourceTabId)
      : null
  if (!window) {
    return <AgentHubOrbBorrowedChat tabId={tabId} />
  }
  return (
    <div
      data-agent-hub-shown-in-mirror
      className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-background text-xs text-muted-foreground"
    >
      <span>{translate('agentHub.tab.shownInMirror', 'Shown in a mirror')}</span>
      <Button
        type="button"
        variant="outline"
        size="xs"
        onClick={() =>
          releaseAgentHubMirrorShownTarget(window.id, activeAgentHubMirrorTab(window).id, {
            keepPinned: false
          })
        }
      >
        {translate('agentHub.tab.bringBack', 'Bring back')}
      </Button>
    </div>
  )
}
