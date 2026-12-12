import { translate } from '@/i18n/i18n'
import { SettingsSubsectionHeader } from '../settings/form-controls/SettingsFormControls'
import { AgentHubMicModeSetting } from './AgentHubMicModeControl'
import { readAgentHubDictationCapabilities } from './agent-hub-dictation-capabilities'

export function AgentHubSettingsVoiceSection(): React.JSX.Element | null {
  if (!readAgentHubDictationCapabilities().improve) {
    return null
  }
  return (
    <section className="space-y-3">
      <SettingsSubsectionHeader title={translate('auto.agentHub.settings.voice', 'Voice')} />
      <AgentHubMicModeSetting />
    </section>
  )
}
