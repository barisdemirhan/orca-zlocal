import { useAppStore } from '@/store'
import { agentHubOrbLaunchAction } from '../../../../shared/agent-hub-orb-settings'
import type { AgentHubOrbAction } from '../../../../shared/agent-hub-settings'
import { readAgentHubOrbBot } from './use-agent-hub-orb-bot'

export function readAgentHubOrbLaunchAction(alternate = false): AgentHubOrbAction {
  return agentHubOrbLaunchAction(
    useAppStore.getState().settings,
    readAgentHubOrbBot()?.agent,
    alternate
  )
}
