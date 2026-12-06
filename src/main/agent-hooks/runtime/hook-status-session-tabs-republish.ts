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
  | 'subscribeStatusFreshness'
  | 'subscribeStatusRowMutations'
  | 'subscribeStatusChanges'
  | 'getStatusChangeSnapshot'
>

/** Status-only changes need session.tabs republishing even without PTY activity, in the list the
 *  row's chat or terminal is in (`getStatusTabList`); a row no record places reaches no list. */
export function installHookStatusSessionTabsRepublish(
  statusStore: StatusStore,
  getRuntime: () => SessionTabsRepublisher | null | undefined
): () => void {
  const activePanes = (statuses: ReturnType<StatusStore['getStatusChangeSnapshot']>) =>
    new Set(
      statuses
        .filter(
          (status) =>
            status.observedInCurrentRuntime &&
            (status.state === 'working' || status.state === 'blocked' || status.state === 'waiting')
        )
        .map((status) => status.paneKey)
    )
  let previousActive = activePanes(statusStore.getStatusChangeSnapshot())
  const unsubscribeStatus = statusStore.subscribeStatusChanges((statuses) => {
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
    const paneKeysByList = new Map<string, { list: TabListRef; statusPaneKeys: string[] }>()
    for (const identity of [mutation.before, mutation.after]) {
      const list = identity ? runtime.getStatusTabList(identity) : null
      if (identity && list) {
        const key = `${list.holder ?? 'host'}\0${list.workspaceId}`
        const existing = paneKeysByList.get(key)
        if (existing) {
          existing.statusPaneKeys.push(identity.paneKey)
        } else {
          paneKeysByList.set(key, { list, statusPaneKeys: [identity.paneKey] })
        }
      }
    }
    for (const { list, statusPaneKeys } of paneKeysByList.values()) {
      runtime.touchSessionTabList(list, { statusPaneKeys })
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
    unsubscribeStatus()
    unsubscribeMutations()
    unsubscribeFreshness()
  }
}
