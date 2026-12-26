import { useEffect, useState } from 'react'
import { useAppStore } from '@/store'

const UNDO_MS = 6000

export type AgentHubInboxUndo = { count: number; undo: () => void }

/** The Inbox's mark-read, remembered for a few seconds so it can be taken back. */
export function useAgentHubInboxUndo(onMarkRead: (paneKeys: string[]) => void): {
  markRead: (paneKeys: string[]) => void
  marked: AgentHubInboxUndo
} {
  const [paneKeys, setPaneKeys] = useState<string[]>([])
  useEffect(() => {
    if (paneKeys.length === 0) {
      return
    }
    const timer = setTimeout(() => setPaneKeys([]), UNDO_MS)
    return () => clearTimeout(timer)
  }, [paneKeys])
  return {
    markRead: (next) => {
      onMarkRead(next)
      setPaneKeys(next)
    },
    marked: {
      count: paneKeys.length,
      undo: () => {
        useAppStore.getState().unacknowledgeAgents(paneKeys)
        setPaneKeys([])
      }
    }
  }
}
