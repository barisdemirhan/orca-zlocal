import { agentHubOrbTintOfAvatarColor } from '../../../../shared/agent-hub-orb-bot-tint'
import {
  normalizeAgentHubOrbName,
  type AgentHubOrbTint
} from '../../../../shared/agent-hub-orb-identity'
import { readAgentHubOrbBot, useAgentHubOrbBot } from './use-agent-hub-orb-bot'

/** What the Orb is called and tinted: its bot's name and colour. */
export function useAgentHubOrbName(): string {
  return normalizeAgentHubOrbName(useAgentHubOrbBot()?.name)
}

export function useAgentHubOrbTint(): AgentHubOrbTint {
  return agentHubOrbTintOfAvatarColor(useAgentHubOrbBot()?.avatarColor)
}

export function readAgentHubOrbName(): string {
  return normalizeAgentHubOrbName(readAgentHubOrbBot()?.name)
}
