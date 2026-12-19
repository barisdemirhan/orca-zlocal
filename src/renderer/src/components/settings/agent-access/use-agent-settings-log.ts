import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import type {
  AgentSettingsAllowanceEntry,
  AgentSettingsChangeEntry,
  AgentSettingsGroupId,
  AgentSettingsLogResult
} from '../../../../../shared/agent-settings-access/agent-settings-access'

const POLL_MS = 5000
const LOCAL = { kind: 'local' } as const

export type AgentSettingsLogState = {
  changes: AgentSettingsChangeEntry[]
  allowances: AgentSettingsAllowanceEntry[]
  failed: boolean
  loaded: boolean
  undo: (id: string) => Promise<void>
  revokeAllowance: (botId: string, group: AgentSettingsGroupId) => Promise<void>
}

/** Polls only while the Settings section is mounted and the window is visible. */
export function useAgentSettingsLog(): AgentSettingsLogState {
  const [changes, setChanges] = useState<AgentSettingsChangeEntry[]>([])
  const [allowances, setAllowances] = useState<AgentSettingsAllowanceEntry[]>([])
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const result = await callRuntimeRpc<AgentSettingsLogResult>(
        LOCAL,
        'agentSettings.log',
        {},
        { background: true }
      )
      setChanges(result.changes)
      setAllowances(result.allowances)
      setFailed(false)
    } catch {
      setFailed(true)
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null
    const stop = (): void => {
      if (timer !== null) {
        clearInterval(timer)
        timer = null
      }
    }
    const sync = (): void => {
      stop()
      if (document.visibilityState === 'visible') {
        void refresh()
        timer = setInterval(() => void refresh(), POLL_MS)
      }
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [refresh])

  const undo = useCallback(
    async (id: string): Promise<void> => {
      try {
        await callRuntimeRpc(LOCAL, 'agentSettings.undo', { id })
      } catch (error) {
        toast.error(
          error instanceof Error && error.message
            ? error.message
            : translate('agentAccess.log.undoFailed', 'Could not undo that change.')
        )
      }
      await refresh()
    },
    [refresh]
  )

  const revokeAllowance = useCallback(
    async (botId: string, group: AgentSettingsGroupId): Promise<void> => {
      try {
        await callRuntimeRpc(LOCAL, 'agentSettings.revokeAllowance', { botId, group })
      } catch (error) {
        toast.error(
          error instanceof Error && error.message
            ? error.message
            : translate('agentAccess.allowances.removeFailed', 'Could not remove that allowance.')
        )
      }
      await refresh()
    },
    [refresh]
  )

  return { changes, allowances, failed, loaded, undo, revokeAllowance }
}
