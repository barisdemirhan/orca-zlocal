import { useSyncExternalStore } from 'react'
import type { AgentHubRunningBotWork } from './agent-hub-running-model'

// Why a store: the rows and the arrow keys both list bot work, and each bot is read by its own hook.
let work: ReadonlyMap<string, AgentHubRunningBotWork> = new Map()
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function publishAgentHubRunningBotWork(botKey: string, next: AgentHubRunningBotWork): void {
  const before = work.get(botKey)
  if (
    before &&
    before.chats === next.chats &&
    before.workspaceChats === next.workspaceChats &&
    before.runs.length === next.runs.length &&
    before.runs.every((run, index) => run.key === next.runs[index]?.key)
  ) {
    return
  }
  work = new Map(work).set(botKey, next)
  listeners.forEach((listener) => listener())
}

export function useAgentHubRunningBotWork(): ReadonlyMap<string, AgentHubRunningBotWork> {
  return useSyncExternalStore(subscribe, () => work)
}
