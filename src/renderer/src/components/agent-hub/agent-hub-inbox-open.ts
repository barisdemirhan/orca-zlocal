import { openBotHomeTab } from '@/lib/bot-catalog'
import { botRefKey } from '@/lib/bot-hosts'
import type { AgentHubRequestBase } from '../../../../shared/agent-hub-requests'
import type { Bot } from '../../../../shared/bot-types'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import { openBotItemInHome } from '../bots/items/bot-item-open'
import type { AgentHubOpenRequest } from './AgentHubPanel'
import { readAgentHubBotIdentity } from './agent-hub-bot-identity-read'
import { mirrorBotChat } from './agent-hub-bot-mirror'
import type { AgentHubInboxItem } from './agent-hub-inbox-model'
import type { AgentHubRequestPresentation } from './agent-hub-request-presentation'
import { threadItem } from './use-agent-hub-panel-items'

/** "Open" goes to where the entry lives; popping it out mirrors that instead. */
export function openAgentHubInboxEntry(
  { payload }: AgentHubInboxItem,
  popout: boolean,
  actions: {
    presentationOf: (host: string, request: AgentHubRequestBase) => AgentHubRequestPresentation
    onJump: (request: AgentHubOpenRequest) => void
    onPopout: (request: AgentHubOpenRequest) => void
  }
): void {
  const show = popout ? actions.onPopout : actions.onJump
  switch (payload.type) {
    case 'thread':
    case 'finished': {
      const item = threadItem(payload.thread)
      if (item) {
        show({ target: item.target, thread: item.thread })
      }
      break
    }
    case 'bot-item':
      if (popout) {
        void mirrorBotChat(payload.bot, payload.item.chat.id)
      } else {
        void openBotItemInHome(payload.bot, payload.item.uid, payload.item.chat)
      }
      break
    case 'request': {
      const { target } = actions.presentationOf(payload.item.host, payload.item.request)
      if (target) {
        show({ target, thread: null })
      }
      break
    }
    case 'connector':
    case 'access':
      void openBotHomeTab(payload.bot)
      break
    case 'suggestion':
      break
  }
}

export function agentHubInboxRunningCount(working: readonly AgentPaneThread[], bot: Bot): number {
  const key = botRefKey(bot)
  return working.filter((thread) => {
    const identity = readAgentHubBotIdentity({ worktree: thread.worktree, tab: thread.tab })
    return identity !== null && botRefKey(identity.bot) === key
  }).length
}
