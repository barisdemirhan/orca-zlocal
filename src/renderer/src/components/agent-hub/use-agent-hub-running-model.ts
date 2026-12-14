import { useCallback, useMemo } from 'react'
import { useBots } from '@/lib/bot-catalog'
import { useAppStore } from '@/store'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import { findAgentHubChatTab } from './agent-hub-chat-tabs'
import type { AgentHubLineage } from './agent-hub-lineage'
import { useAgentHubRunningBotWork } from './agent-hub-running-bot-work-store'
import { buildAgentHubRunningModel, type AgentHubRunningModel } from './agent-hub-running-model'
import { useAgentHubWorktreeBot } from './use-agent-hub-worktree-bot'

/** The Running tab's cards, shared by its rows and the arrow keys. */
export function useAgentHubRunningModel(
  working: readonly AgentPaneThread[],
  lineage: AgentHubLineage
): AgentHubRunningModel {
  const botOf = useAgentHubWorktreeBot()
  const bots = useBots(botOf !== undefined)
  const workByBot = useAgentHubRunningBotWork()
  const tabs = useAppStore((s) => s.unifiedTabsByWorktree)
  const sessionOf = useCallback(
    (thread: AgentPaneThread) =>
      findAgentHubChatTab({ unifiedTabsByWorktree: tabs }, thread.tab.id)?.entityId ?? null,
    [tabs]
  )
  return useMemo(
    () =>
      buildAgentHubRunningModel({
        working,
        lineage,
        botOf,
        botWork: botOf ? bots.flatMap((bot) => workByBot.get(`${bot.hostId}:${bot.id}`) ?? []) : [],
        sessionOf
      }),
    [working, lineage, botOf, bots, workByBot, sessionOf]
  )
}
