import type { TabListRef } from '../../bots/team-share/teammate-rules'
import type { AgentHookServer } from '../server/agent-hook-server'
import type { AgentHubLedger } from '../../runtime/agent-hub/agent-hub-ledger'

type StatusRowIdentity = { paneKey: string; worktreeId?: string; terminalHandle?: string }

type SessionTabsRepublisher = {
  agentHub?: Pick<AgentHubLedger, 'clearProgress'>
  getStatusTabList(identity: StatusRowIdentity): TabListRef | null
  scheduleSessionTabListAgentStatusHeartbeat(list: TabListRef, paneKey?: string): void
  touchSessionTabList(list: TabListRef, options?: { statusPaneKeys?: readonly string[] }): void
}

type StatusStore = Pick<
  AgentHookServer,
  'subscribeStatusFreshness' | 'subscribeStatusRowMutations'
> &
  Partial<Pick<AgentHookServer, 'subscribeStatusChanges' | 'getStatusChangeSnapshot'>>

function sameStatusRowIdentity(a: StatusRowIdentity, b: StatusRowIdentity): boolean {
  return (
    a.paneKey === b.paneKey &&
    a.worktreeId === b.worktreeId &&
    a.terminalHandle === b.terminalHandle
  )
}

/** Status-only changes need session.tabs republishing even without PTY activity, in the list the
 *  row's chat or terminal is in (`getStatusTabList`); a row no record places reaches no list. */
export function installHookStatusSessionTabsRepublish(
  statusStore: StatusStore,
  getRuntime: () => SessionTabsRepublisher | null | undefined
): () => void {
  const activePanes = (statuses: ReturnType<AgentHookServer['getStatusChangeSnapshot']>) =>
    new Set(
      statuses
        .filter(
          (status) =>
            status.observedInCurrentRuntime &&
            (status.state === 'working' || status.state === 'blocked' || status.state === 'waiting')
        )
        .map((status) => status.paneKey)
    )
  let previousActive = activePanes(statusStore.getStatusChangeSnapshot?.() ?? [])
  const unsubscribeStatus = statusStore.subscribeStatusChanges?.((statuses) => {
    for (const status of statuses) {
      // Only a finished turn clears it: blocked/waiting resume the same work, and an absent or
      // unconfirmed host row is not evidence that a remote turn ended.
      if (
        status.observedInCurrentRuntime &&
        status.state === 'done' &&
        previousActive.has(status.paneKey)
      ) {
        getRuntime()?.agentHub?.clearProgress(status.paneKey)
      }
    }
    previousActive = activePanes(statuses)
  })
  const unsubscribeMutations = statusStore.subscribeStatusRowMutations((mutation) => {
    const runtime = getRuntime()
    if (!runtime) {
      return
    }
    const { before, after } = mutation
    if (!before && !after) {
      return
    }
    if (!before || !after || sameStatusRowIdentity(before, after)) {
      const identity = after ?? before
      if (!identity) {
        return
      }
      const list = runtime.getStatusTabList(identity)
      if (list) {
        runtime.touchSessionTabList(list, { statusPaneKeys: [identity.paneKey] })
      }
      return
    }
    const beforeList = runtime.getStatusTabList(before)
    const afterList = runtime.getStatusTabList(after)
    if (
      beforeList &&
      afterList &&
      beforeList.holder === afterList.holder &&
      beforeList.workspaceId === afterList.workspaceId
    ) {
      runtime.touchSessionTabList(beforeList, { statusPaneKeys: [before.paneKey, after.paneKey] })
      return
    }
    if (beforeList) {
      runtime.touchSessionTabList(beforeList, { statusPaneKeys: [before.paneKey] })
    }
    if (afterList) {
      runtime.touchSessionTabList(afterList, { statusPaneKeys: [after.paneKey] })
    }
  })
  const unsubscribeFreshness = statusStore.subscribeStatusFreshness((status) => {
    const runtime = getRuntime()
    const list = runtime?.getStatusTabList(status)
    if (runtime && list) {
      runtime.scheduleSessionTabListAgentStatusHeartbeat(list, status.paneKey)
    }
  })
  return () => {
    unsubscribeStatus?.()
    unsubscribeMutations()
    unsubscribeFreshness()
  }
}
