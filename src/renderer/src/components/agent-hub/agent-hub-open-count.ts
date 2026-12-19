import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import type { AgentHubInboxModel } from './agent-hub-inbox-model'
import { agentHubThreadFailed } from './agent-hub-lists'
import {
  readAgentHubPanelListState,
  updateAgentHubPanelListState
} from './agent-hub-panel-list-state'

/** A dock count that opens the Inbox on what it counts. */
export type AgentHubDockCount = 'ask' | 'done' | 'failed'

/**
 * Points the Inbox at a count's items: the side that has them (Bots first) in the matching mode.
 * `paneKey` is the newest such result, for the list layout, which has no modes.
 */
function aimAgentHubInboxAt(
  count: AgentHubDockCount,
  boxes: AgentHubInboxModel['boxes'],
  finished: readonly AgentPaneThread[]
): { paneKey: string | null; changed: boolean } {
  const paneKey =
    count === 'ask'
      ? null
      : (finished.find((thread) => agentHubThreadFailed(thread) === (count === 'failed'))
          ?.paneKey ?? null)
  const has = (side: 'bots' | 'agents'): boolean =>
    boxes.some(
      (box) =>
        box.side === side &&
        box.groups.some(
          (group) =>
            (count === 'ask' ? group.asks : count === 'done' ? group.results : group.fails).length >
            0
        )
    )
  const side = has('bots') ? 'bots' : has('agents') ? 'agents' : null
  if (!side) {
    return { paneKey, changed: false }
  }
  const state = readAgentHubPanelListState()
  const mode = count === 'ask' ? 'needs-you' : 'results'
  const changed = state.side !== side || state.inboxModes[side] !== mode
  if (changed) {
    updateAgentHubPanelListState({ side, inboxModes: { ...state.inboxModes, [side]: mode } })
  }
  return { paneKey, changed }
}

/** Like a tab button, a second click on the view already showing closes the hub. */
export function openAgentHubCount(
  count: AgentHubDockCount,
  boxes: AgentHubInboxModel['boxes'],
  finished: readonly AgentPaneThread[],
  hub: { inboxShowing: boolean; close: () => void; open: (paneKey: string | null) => void }
): void {
  const { paneKey, changed } = aimAgentHubInboxAt(count, boxes, finished)
  if (!changed && hub.inboxShowing) {
    hub.close()
  } else {
    hub.open(paneKey)
  }
}
