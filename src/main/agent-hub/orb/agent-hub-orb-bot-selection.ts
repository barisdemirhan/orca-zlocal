import {
  newChatPermissionMode,
  type AgentChatPermissionMode
} from '../../../shared/agent-launch/permissions/agent-chat-permission-mode'
import type { Bot } from '../../../shared/bot-types'

/** What the Orb's chat runs with: the agent, model and permission it was started on. */
export type AgentHubOrbSelection = {
  /** The bot the chat belongs to; a different bot is a different chat, never a changed setting. */
  botId?: string
  agent: string
  model: string | null
  permission: AgentChatPermissionMode | null
}

/** The selection a bot's chats start with: its own agent, model and permission mode. */
export function agentHubOrbBotSelection(bot: Bot): AgentHubOrbSelection {
  const chosen = bot.permissionMode ? newChatPermissionMode(bot.agent, bot.permissionMode) : null
  return {
    botId: bot.id,
    agent: bot.agent,
    model: bot.launch?.model?.trim() || null,
    permission: chosen === 'own' ? null : chosen
  }
}
