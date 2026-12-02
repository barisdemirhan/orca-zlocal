import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useAgentHubOrbPanel } from './agent-hub-orb-panel-store'
import { create } from 'zustand'

type AgentHubChatDestination = {
  tabId: string
  /** The mirror window showing the chat, and its drawer key (`agentHubMirrorSourceKey`). */
  windowId: string
  sourceKey: string
  /** The mirror's slot the chat's retained view moves into. */
  element: HTMLElement
  visible: boolean
  focused: boolean
}

const useDestinations = create<{ byTabId: ReadonlyMap<string, AgentHubChatDestination> }>(() => ({
  byTabId: new Map()
}))

export function setAgentHubChatDestinations(entries: readonly AgentHubChatDestination[]): void {
  useDestinations.setState({ byTabId: new Map(entries.map((entry) => [entry.tabId, entry])) })
}

export function useAgentHubChatDestination(tabId: string): AgentHubChatDestination | null {
  return useDestinations((state) => state.byTabId.get(tabId) ?? null)
}

export function useAgentHubRetainedChatIds(): readonly string[] {
  const mirrors = useDestinations(useShallow((state) => [...state.byTabId.keys()]))
  const orbTab = useAgentHubOrbPanel((state) => state.session?.tabId)
  const shownTab = useAgentHubOrbPanel((state) => state.shownTabId)
  return useMemo(
    () => [...new Set([...mirrors, ...(orbTab ? [orbTab] : []), ...(shownTab ? [shownTab] : [])])],
    [mirrors, orbTab, shownTab]
  )
}
