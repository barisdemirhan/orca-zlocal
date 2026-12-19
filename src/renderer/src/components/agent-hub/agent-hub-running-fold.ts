import {
  readAgentHubPanelListState,
  updateAgentHubPanelListState
} from './agent-hub-panel-list-state'

/** Folds or unfolds a Running card or parent row for the session. */
export function toggleAgentHubRunningFold(key: string, open: boolean): void {
  const closed = new Set(readAgentHubPanelListState().runningClosed)
  if (open) {
    closed.add(key)
  } else {
    closed.delete(key)
  }
  updateAgentHubPanelListState({ runningClosed: closed })
}

/** ← folds and → unfolds the selected card or parent. */
export function handleAgentHubRunningFoldKey(
  event: React.KeyboardEvent,
  fold: { key: string; open: boolean }
): boolean {
  if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) {
    return false
  }
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
    return false
  }
  event.preventDefault()
  if (fold.open === (event.key === 'ArrowLeft')) {
    toggleAgentHubRunningFold(fold.key, fold.open)
  }
  return true
}
