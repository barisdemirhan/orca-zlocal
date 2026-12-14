import type { GlobalSettings } from '../../../shared/settings/global-settings-types'

// Read by Agent Hub requests: hub events go only to desktops that run the hub.
export type RuntimeStoreAgentHubSettings = {
  experimentalAgentHub?: GlobalSettings['experimentalAgentHub']
  agentHubAgentControl?: GlobalSettings['agentHubAgentControl']
  agentHubAgentOwnCard?: GlobalSettings['agentHubAgentOwnCard']
  agentHubOrbAgent?: GlobalSettings['agentHubOrbAgent']
  agentHubOrbModel?: GlobalSettings['agentHubOrbModel']
  agentHubOrbPermission?: GlobalSettings['agentHubOrbPermission']
  agentHubOrbCwd?: GlobalSettings['agentHubOrbCwd']
  agentHubOrbPlacement?: GlobalSettings['agentHubOrbPlacement']
  agentHubOrbSpeakReplies?: GlobalSettings['agentHubOrbSpeakReplies']
  agentHubOrbName?: GlobalSettings['agentHubOrbName']
  agentHubOrbTone?: GlobalSettings['agentHubOrbTone']
  agentHubOrbTint?: GlobalSettings['agentHubOrbTint']
  agentHubOrbMemorySuggestions?: GlobalSettings['agentHubOrbMemorySuggestions']
}
