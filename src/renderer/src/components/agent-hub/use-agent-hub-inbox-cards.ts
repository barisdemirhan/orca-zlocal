import { useCallback, useMemo, useState } from 'react'
import { useAppStore } from '@/store'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import { findAgentHubChatTab } from './agent-hub-chat-tabs'
import { agentHubInboxChatPlace, type AgentHubInboxBotTree } from './agent-hub-inbox-chat-place'
import type { AgentHubInboxItem, AgentHubInboxModel } from './agent-hub-inbox-model'
import type { AgentHubInboxSide } from './agent-hub-inbox-groups'
import {
  buildAgentHubInboxCards,
  type AgentHubInboxProject,
  type AgentHubInboxRow,
  type AgentHubInboxSenderCard
} from './agent-hub-inbox-sender-cards'
import { useAgentHubPanelListState, type AgentHubInboxMode } from './agent-hub-panel-list-state'

const NO_CARDS: AgentHubInboxSenderCard[] = []

function sessionOf(thread: AgentPaneThread): string | null {
  return findAgentHubChatTab(useAppStore.getState(), thread.tab.id)?.entityId ?? null
}

/** The mode's sender cards and their rows; Suggestions stays one flat list. */
export function useAgentHubInboxCards(
  boxes: AgentHubInboxModel['boxes'],
  side: AgentHubInboxSide,
  mode: AgentHubInboxMode,
  projectOf: ((entry: AgentHubInboxItem) => AgentHubInboxProject | null) | undefined
): {
  cards: AgentHubInboxSenderCard[]
  rows: AgentHubInboxRow[]
  reportBotTree: (groupKey: string, tree: AgentHubInboxBotTree) => void
} {
  const { sortWithin } = useAgentHubPanelListState()
  const [trees, setTrees] = useState<ReadonlyMap<string, AgentHubInboxBotTree>>(new Map())
  const reportBotTree = useCallback((groupKey: string, tree: AgentHubInboxBotTree): void => {
    setTrees((current) => {
      const known = current.get(groupKey)
      return known?.chats === tree.chats && known.workspaceChats === tree.workspaceChats
        ? current
        : new Map(current).set(groupKey, tree)
    })
  }, [])
  const groups = boxes.find((box) => box.side === side)?.groups
  const cards = useMemo(
    () =>
      mode === 'suggestions'
        ? NO_CARDS
        : buildAgentHubInboxCards(groups ?? [], {
            mode,
            within: sortWithin,
            projectOf: (entry) => projectOf?.(entry) ?? null,
            placeOf: (entry, groupKey) =>
              agentHubInboxChatPlace(entry, trees.get(groupKey), sessionOf)
          }),
    [groups, mode, projectOf, sortWithin, trees]
  )
  const rows = useMemo(
    () =>
      mode === 'suggestions'
        ? (groups ?? []).flatMap((group) =>
            group.suggestions.map((entry) => ({ group, entry, workerName: null }))
          )
        : cards.flatMap((card) => card.rows),
    [cards, groups, mode]
  )
  return { cards, rows, reportBotTree }
}
