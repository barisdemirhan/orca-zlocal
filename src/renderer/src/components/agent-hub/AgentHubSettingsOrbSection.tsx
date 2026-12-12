import { translate } from '@/i18n/i18n'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import {
  normalizeAgentHubOrbMotion,
  type AgentHubOrbMotion
} from '../../../../shared/agent-hub-orb-motion-setting'
import {
  SettingsRow,
  SettingsSegmentedControl,
  SettingsSubsectionHeader,
  SettingsSwitchRow
} from '../settings/form-controls/SettingsFormControls'
import { AgentHubSettingsOrbChatRows } from './AgentHubSettingsOrbChatRows'
import { AgentHubSettingsOrbActions } from './AgentHubSettingsOrbActions'
import { AgentHubSettingsOrbBotRow } from './AgentHubSettingsOrbBotRow'
import { SurfaceSwitchRow } from './AgentHubSettingsSurfaceRows'

export function AgentHubSettingsOrbSection({
  settings,
  updateSettings
}: {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
}): React.JSX.Element {
  const placementLabel = translate('auto.agentHub.orb.placement', 'Placement')
  const motionLabel = translate('agentHub.orb.motion.label', 'Orb motion')
  const motion = normalizeAgentHubOrbMotion(settings.agentHubOrbMotion)
  const placement =
    settings.agentHubOrbPlacement === 'dock' ||
    settings.agentHubOrbPlacement === 'statusBar' ||
    settings.agentHubOrbPlacement === 'hidden'
      ? settings.agentHubOrbPlacement
      : 'floating'
  return (
    <section className="@container space-y-3">
      <SettingsSubsectionHeader
        title={translate('auto.agentHub.settings.orb', 'Orb')}
        description={translate(
          'agentHub.orb.botCopy',
          "The Orb is one of your bots. Its name, look, personality, memory, agent, model and approvals are set on that bot's page."
        )}
      />
      <AgentHubSettingsOrbBotRow />
      <AgentHubSettingsOrbActions settings={settings} updateSettings={updateSettings} />
      <AgentHubSettingsOrbChatRows updateSettings={updateSettings} />
      <SettingsRow
        label={placementLabel}
        control={
          <SettingsSegmentedControl
            value={placement}
            ariaLabel={placementLabel}
            onChange={(value) => updateSettings({ agentHubOrbPlacement: value })}
            options={[
              { value: 'floating', label: translate('auto.agentHub.orb.floating', 'Floating') },
              {
                value: 'dock',
                label: translate('auto.components.settings.ExperimentalPane.agentHub.dock', 'Dock')
              },
              {
                value: 'statusBar',
                label: translate(
                  'auto.components.settings.ExperimentalPane.agentHub.statusBar',
                  'Status bar'
                )
              },
              { value: 'hidden', label: translate('auto.agentHub.orb.hidden', 'Hidden') }
            ]}
          />
        }
      />
      <SettingsRow
        label={motionLabel}
        description={translate(
          'agentHub.orb.motion.hint',
          'How much the sphere moves. The system Reduce Motion setting does not change it.'
        )}
        control={
          <SettingsSegmentedControl<AgentHubOrbMotion>
            value={motion}
            ariaLabel={motionLabel}
            onChange={(value) => updateSettings({ agentHubOrbMotion: value })}
            options={[
              { value: 'full', label: translate('agentHub.orb.motion.full', 'Full') },
              { value: 'calm', label: translate('agentHub.orb.motion.calm', 'Calm') },
              { value: 'off', label: translate('agentHub.orb.motion.off', 'Off') }
            ]}
          />
        }
      />
      <SettingsSwitchRow
        label={translate('agentHub.orb.bot.otherBots', "Other bots' questions")}
        description={translate(
          'agentHub.orb.bot.otherBotsHint',
          'Questions from your other bots also appear beside the Orb and count on its badge.'
        )}
        checked={settings.agentHubOrbOtherBots === true}
        onChange={() =>
          updateSettings({ agentHubOrbOtherBots: settings.agentHubOrbOtherBots !== true })
        }
      />
      <SurfaceSwitchRow
        settingKey="agentHubOrbKeepLiveOnSwitch"
        label={translate('agentHub.settings.keepLiveOnSwitch', 'Keep Live on chat switch')}
        description={translate(
          'agentHub.settings.keepLiveOnSwitchCopy',
          'A live conversation stays with its chat when you show another chat.'
        )}
        updateSettings={updateSettings}
      />
    </section>
  )
}
