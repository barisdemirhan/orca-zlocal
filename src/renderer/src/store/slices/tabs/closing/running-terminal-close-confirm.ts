import { create } from 'zustand'
import type { ExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import type { AgentType } from '../../../../../../shared/agent-status/contracts/agent-status-types'
import type { CloseTerminalDialogCopyKind } from '@/components/terminal-pane/layout/close/CloseTerminalDialog'

/** A pending confirmation for closing a terminal tab whose shell still has a
 *  running child process. `onConfirm` performs the original close. */
export type RunningTerminalCloseConfirmRequest = {
  terminalTabId: string
  copyKind: CloseTerminalDialogCopyKind
  /** Whether the running-terminal opt-out may also accept this request. */
  allowSkipConfirm?: boolean
  /** The agent the title names; absent when unknown or several agents are busy. */
  agent?: AgentType
  worktreeId?: string
  /** A chat's display identity is distinct from its one-use consent token. */
  chat?: { tabId: string; label: string; owner: ExecutionHostId | null }
  onConfirm: () => void
  onCancel?: () => void
}

type PendingCloseRequest = RunningTerminalCloseConfirmRequest & {
  requestId: number
}

export type RunningTerminalCloseConfirmState = {
  runningTerminalCloseConfirm: PendingCloseRequest | null
  queuedRequests: readonly PendingCloseRequest[]
  requestRunningTerminalCloseConfirm: (request: RunningTerminalCloseConfirmRequest) => void
  confirmRunningTerminalClose: () => void
  /** Accepts opt-out eligible requests, leaving explicit agent confirmations pending. */
  confirmAllRunningTerminalCloses: () => void
  dismissRunningTerminalClose: () => boolean
}

/** Folds a duplicate request for the same tab into the pending one instead of dropping it,
 *  so two surfaces closing the same tab both get their callback. */
function mergeRequests(
  pending: PendingCloseRequest,
  duplicate: RunningTerminalCloseConfirmRequest
): PendingCloseRequest {
  return {
    ...pending,
    copyKind: duplicate.copyKind === 'agent' ? 'agent' : pending.copyKind,
    allowSkipConfirm: pending.allowSkipConfirm !== false && duplicate.allowSkipConfirm !== false,
    onConfirm: () => {
      pending.onConfirm()
      duplicate.onConfirm()
    },
    onCancel: () => {
      pending.onCancel?.()
      duplicate.onCancel?.()
    }
  }
}

// Keep dialog-only state outside AppState: closeTerminalTab fixtures use partial stores and cannot safely dispatch through the app singleton.
export const useRunningTerminalCloseConfirmStore = create<RunningTerminalCloseConfirmState>()((
  set,
  get
) => {
  let nextRequestId = 0
  // Guard dialog replacement against held Enter/double-click closing an unseen second tab, like pin confirmation.
  const INTER_REQUEST_ACTION_GUARD_MS = 350
  let nextRequestActionAllowedAt = 0

  const advanceRequest = (): boolean => {
    const [next = null, ...queuedRequests] = get().queuedRequests
    set({ runningTerminalCloseConfirm: next, queuedRequests })
    return next !== null
  }

  const guardNextAction = (revealedNextRequest: boolean): void => {
    nextRequestActionAllowedAt = revealedNextRequest
      ? Date.now() + INTER_REQUEST_ACTION_GUARD_MS
      : 0
  }

  return {
    runningTerminalCloseConfirm: null,
    queuedRequests: [],

    requestRunningTerminalCloseConfirm: (request) => {
      const visible = get().runningTerminalCloseConfirm
      // Async process probes allow duplicate clicks before opening; share one prompt while resolving both closes.
      if (visible?.terminalTabId === request.terminalTabId) {
        set({ runningTerminalCloseConfirm: mergeRequests(visible, request) })
        return
      }
      const { queuedRequests } = get()
      const queuedIndex = queuedRequests.findIndex(
        (queued) => queued.terminalTabId === request.terminalTabId
      )
      if (queuedIndex !== -1) {
        set({
          queuedRequests: queuedRequests.map((entry, index) =>
            index === queuedIndex ? mergeRequests(entry, request) : entry
          )
        })
        return
      }
      const pending = { ...request, requestId: ++nextRequestId }
      if (visible) {
        // Queue rapid busy-tab closes or replacing the request strands its callback.
        set({ queuedRequests: [...queuedRequests, pending] })
        return
      }
      set({ runningTerminalCloseConfirm: pending })
    },

    confirmRunningTerminalClose: () => {
      const request = get().runningTerminalCloseConfirm
      if (!request || Date.now() < nextRequestActionAllowedAt) {
        return
      }
      // Advance before onConfirm so reentrant closes cannot see the stale request.
      guardNextAction(advanceRequest())
      request.onConfirm()
    },

    confirmAllRunningTerminalCloses: () => {
      if (Date.now() < nextRequestActionAllowedAt) {
        return
      }
      const pending = [get().runningTerminalCloseConfirm, ...get().queuedRequests]
      const required = pending.filter(
        (request): request is PendingCloseRequest => request?.allowSkipConfirm === false
      )
      const [next = null, ...rest] = required
      set({ runningTerminalCloseConfirm: next, queuedRequests: rest })
      guardNextAction(next !== null)
      for (const request of pending) {
        if (request && request.allowSkipConfirm !== false) {
          request.onConfirm()
        }
      }
    },

    dismissRunningTerminalClose: () => {
      const request = get().runningTerminalCloseConfirm
      if (!request || Date.now() < nextRequestActionAllowedAt) {
        return false
      }
      guardNextAction(advanceRequest())
      // Why: callers such as the tab-group model resume their own cleanup on cancel.
      request.onCancel?.()
      return true
    }
  }
})
