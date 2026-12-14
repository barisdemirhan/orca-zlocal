import { useEffect, useRef, useState } from 'react'
import type { AgentHubInboxModel } from './agent-hub-inbox-model'
import { agentHubInboxSenderName } from './agent-hub-inbox-sender'

const ANSWERED_LINGER_MS = 1800

export type AgentHubAnsweredGhost = {
  id: string
  side: 'bots' | 'agents'
  name: string
  /** The sender group it left, so its card can show the ghost. */
  groupKey: string
}

/** An ask that left the Inbox shows "Answered" for 1.8 s before its row goes. */
export function useAgentHubAnsweredGhosts(model: AgentHubInboxModel): AgentHubAnsweredGhost[] {
  const known = useRef(new Map<string, AgentHubAnsweredGhost>())
  const [ghosts, setGhosts] = useState<AgentHubAnsweredGhost[]>([])
  useEffect(() => {
    const now = new Map<string, AgentHubAnsweredGhost>()
    for (const box of model.boxes) {
      for (const group of box.groups) {
        for (const ask of group.asks) {
          const name = agentHubInboxSenderName(group)
          now.set(ask.id, { id: ask.id, side: box.side, name, groupKey: group.key })
        }
      }
    }
    for (const entry of model.hiddenEntries) {
      now.set(entry.id, { id: entry.id, side: entry.side, name: '', groupKey: '' })
    }
    const gone = [...known.current.values()].filter((ghost) => !now.has(ghost.id) && ghost.name)
    known.current = now
    if (gone.length === 0) {
      return
    }
    setGhosts((current) => [...current, ...gone])
    const timer = setTimeout(
      () => setGhosts((current) => current.filter((ghost) => !gone.includes(ghost))),
      ANSWERED_LINGER_MS
    )
    return () => clearTimeout(timer)
  }, [model])
  return ghosts
}
