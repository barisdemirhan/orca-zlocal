import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import { agentHubSection, agentHubStateSince, agentHubThreadFailed } from './agent-hub-lists'

const DAY_MS = 24 * 60 * 60 * 1000

/** The panes whose unread result is old enough to be marked read; `days` 0 marks none. */
export function selectAgentHubAutoReadPaneKeys(
  threads: readonly AgentPaneThread[],
  options: {
    now: number
    days: number
    keepFailed: boolean
    /** A result the owner put back to unread stays that way. */
    isProtected?: (thread: AgentPaneThread) => boolean
  }
): string[] {
  const { now, days, keepFailed, isProtected } = options
  if (days <= 0) {
    return []
  }
  return threads.flatMap((thread) => {
    const finishedAt = agentHubStateSince(thread)
    const due =
      agentHubSection(thread) === 'finished' &&
      finishedAt > 0 &&
      now - finishedAt >= days * DAY_MS &&
      !(keepFailed && agentHubThreadFailed(thread)) &&
      !isProtected?.(thread)
    return due ? [thread.paneKey] : []
  })
}
