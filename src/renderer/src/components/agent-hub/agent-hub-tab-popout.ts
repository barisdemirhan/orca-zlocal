import { findAgentHubMirrorMembership } from './agent-hub-mirror-membership'
import { useAppStore } from '@/store'
import { isStructuredTab } from '../../../../shared/agent-session/view/structured-agent-session-tab'
import { isTerminalSourceVisible } from '../terminal-pane/terminal-source-visibility'
import { isAgentHubCanvasOpen } from './agent-hub-canvas-store'
import { readAgentHubMirrors } from './agent-hub-mirror-store'
import { openAgentHubMirrorInLayout } from './agent-hub-floating-arrangement'
import type { AgentHubPaneTarget } from './agent-hub-pane-target'

export function popOutAgentHubTab(target: AgentHubPaneTarget): void {
  const state = useAppStore.getState()
  if (state.settings?.experimentalAgentHub !== true) {
    return
  }
  const existing = findAgentHubMirrorMembership(readAgentHubMirrors(), target)
  if (existing) {
    openAgentHubMirrorInLayout(target)
    return
  }
  const worktreeId = target.worktree.id
  const tab = state.unifiedTabsByWorktree[worktreeId]?.find(
    (item) =>
      (item.contentType === 'terminal' && item.entityId === target.tab.id) ||
      (isStructuredTab(item) && item.id === target.tab.id)
  )
  const group = state.groupsByWorktree[worktreeId]?.find((item) => item.id === tab?.groupId)
  const visible = isTerminalSourceVisible(state, worktreeId, target.tab.id, isAgentHubCanvasOpen())
  // The workspace moves on to a neighbour; a lone tab shows AgentHubShownInMirror instead.
  const index = visible && tab && group ? group.tabOrder.indexOf(tab.id) : -1
  const neighbor = index >= 0 ? (group?.tabOrder[index + 1] ?? group?.tabOrder[index - 1]) : null
  if (neighbor && group) {
    state.activateTab(neighbor, { worktreeId })
    state.focusGroup(worktreeId, group.id)
  }
  openAgentHubMirrorInLayout(target)
}
