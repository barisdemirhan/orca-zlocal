import { useEffect, useRef } from 'react'
import { useAppStore } from '@/store'
import { appStoreActions } from '@/store/actions'
import { useNow } from '@/lib/window-activity/use-now'
import { isPairedWebClientWindow } from '@/app-shell/chrome/desktop-window-chrome'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import { selectAgentHubAutoReadPaneKeys } from './agent-hub-finished-auto-read'
import { agentHubIndicatorKind, agentHubStateSince } from './agent-hub-lists'
import { useAgentHubPreferences } from './use-agent-hub-settings'

const AUTO_READ_INTERVAL_MS = 10 * 60_000

/** Marks old finished agents read, through the same action as "Mark all read". */
export function useAgentHubFinishedAutoRead(threads: readonly AgentPaneThread[]): void {
  const { finishedAutoReadDays: days, finishedAutoReadKeepFailed: keepFailed } =
    useAgentHubPreferences()
  // Before both load, a saved "Never" and the saved read marks are not known yet.
  const ready = useAppStore((s) => s.persistedUIReady && s.settings !== null)
  const acknowledgeAgents = appStoreActions.acknowledgeAgents
  const now = useNow(AUTO_READ_INTERVAL_MS)
  // Results seen read this session: unread again means the owner asked for it.
  const seenReadRef = useRef(new Set<string>())
  useEffect(() => {
    // The host's own window decides; a paired client must not clear its unread state by age.
    if (!ready || isPairedWebClientWindow()) {
      return
    }
    const turnKey = (thread: AgentPaneThread): string =>
      `${thread.paneKey}:${agentHubStateSince(thread)}`
    for (const thread of threads) {
      if (agentHubIndicatorKind(thread) === 'read') {
        seenReadRef.current.add(turnKey(thread))
      }
    }
    const manual = useAppStore.getState().manuallyUnreadTurnsByPaneKey
    const due = selectAgentHubAutoReadPaneKeys(threads, {
      now,
      days,
      keepFailed,
      isProtected: (thread) =>
        manual[thread.paneKey] !== undefined || seenReadRef.current.has(turnKey(thread))
    })
    if (due.length > 0) {
      acknowledgeAgents(due, undefined, 'explicit')
    }
  }, [threads, now, days, keepFailed, ready, acknowledgeAgents])
}
