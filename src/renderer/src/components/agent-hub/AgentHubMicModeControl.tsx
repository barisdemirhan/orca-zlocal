import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { appStoreActions } from '@/store/actions'
import { normalizeAgentHubMicMode } from '../../../../shared/agent-hub-settings'
import { SettingsSwitchRow } from '../settings/form-controls/SettingsFormControls'

export function AgentHubMicModeSetting(): React.JSX.Element {
  const improve = useAppStore(
    (s) => normalizeAgentHubMicMode(s.settings?.agentHubMicMode) === 'improve'
  )
  const updateSettings = appStoreActions.updateSettings
  return (
    <SettingsSwitchRow
      label={translate('agentHub.mic.improveWithAgent', 'Improve with an agent')}
      description={translate(
        'agentHub.mic.modeSwitchCopy',
        'When on, the mirror microphone dictates and improves; Shift-click does the opposite.'
      )}
      checked={improve}
      onChange={() => void updateSettings({ agentHubMicMode: improve ? 'dictate' : 'improve' })}
    />
  )
}
