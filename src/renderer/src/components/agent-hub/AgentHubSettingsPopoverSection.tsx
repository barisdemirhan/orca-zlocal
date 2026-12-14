import { translate } from '@/i18n/i18n'
import {
  SettingsRow,
  SettingsSegmentedControl,
  SettingsSubsectionHeader,
  SettingsSwitchRow
} from '../settings/form-controls/SettingsFormControls'
import { useBotsEnabled } from '@/lib/bot-catalog'
import { SurfaceChoiceRow, SurfaceSwitchRow } from './AgentHubSettingsSurfaceRows'
import type { AgentHubSettingsSectionProps } from './agent-hub-settings-section-props'
import {
  AGENT_HUB_FINISHED_AUTO_READ_DAYS,
  type AgentHubDefaultTab
} from '../../../../shared/agent-hub-settings'

function autoReadLabel(days: number): string {
  return days === 0
    ? translate('agentHub.settings.autoReadNever', 'Never')
    : days === 1
      ? translate('agentHub.settings.autoReadDay', '1 day')
      : translate('agentHub.settings.autoReadDays', '{{value0}} days', { value0: days })
}

export function AgentHubSettingsPopoverSection({
  preferences,
  updateSettings
}: AgentHubSettingsSectionProps): React.JSX.Element {
  const botsEnabled = useBotsEnabled()
  return (
    <section className="space-y-3">
      <SettingsSubsectionHeader
        className="pt-2"
        title={translate('auto.components.settings.ExperimentalPane.agentHub.popover', 'Popover')}
      />
      <SurfaceChoiceRow
        settingKey="agentHubPanelLayout"
        label={translate('agentHub.settings.layout', 'Layout')}
        description={translate(
          'agentHub.settings.layoutCopy',
          'List: one list split by state, the selected agent beside it. Classic: the tabbed hub.'
        )}
        options={[
          { value: 'list', label: translate('agentHub.settings.layoutList', 'List') },
          { value: 'classic', label: translate('agentHub.settings.layoutClassic', 'Classic') }
        ]}
        updateSettings={updateSettings}
      />
      <SettingsRow
        label={translate(
          'auto.components.settings.ExperimentalPane.agentHub.defaultTab',
          'Open on'
        )}
        description={translate(
          'auto.components.settings.ExperimentalPane.agentHub.defaultTabCopy',
          'When nobody is waiting; a waiting agent always opens the Inbox.'
        )}
        control={
          <SettingsSegmentedControl<AgentHubDefaultTab>
            value={preferences.defaultTab}
            size="sm"
            onChange={(value) => updateSettings({ agentHubDefaultTab: value })}
            ariaLabel={translate(
              'auto.components.settings.ExperimentalPane.agentHub.defaultTab',
              'Open on'
            )}
            options={[
              { value: 'inbox', label: translate('agentHub.tab.inbox', 'Inbox') },
              { value: 'running', label: translate('agentHub.tab.running', 'Running') },
              { value: 'agents', label: translate('agentHub.tab.agents', 'Agents') },
              { value: 'all', label: translate('agentHub.tab.all', 'All terminals') }
            ]}
          />
        }
      />
      <SettingsSwitchRow
        label={translate(
          'auto.components.settings.ExperimentalPane.agentHub.showShells',
          'List plain shells in All terminals'
        )}
        checked={preferences.showShells}
        onChange={() => updateSettings({ agentHubShowShells: !preferences.showShells })}
      />
      <SettingsRow
        label={translate('agentHub.settings.autoRead', 'Mark finished agents read after')}
        description={translate(
          'agentHub.settings.autoReadCopy',
          'Old results leave the finished count, the Inbox and the Agents tab. Terminals stay open.'
        )}
        control={
          <SettingsSegmentedControl<number>
            value={preferences.finishedAutoReadDays}
            size="sm"
            onChange={(value) => updateSettings({ agentHubFinishedAutoReadDays: value })}
            ariaLabel={translate('agentHub.settings.autoRead', 'Mark finished agents read after')}
            options={AGENT_HUB_FINISHED_AUTO_READ_DAYS.map((days) => ({
              value: days,
              label: autoReadLabel(days)
            }))}
          />
        }
      />
      <SettingsSwitchRow
        label={translate(
          'agentHub.settings.autoReadKeepFailed',
          'Keep failed and interrupted until I look'
        )}
        checked={preferences.finishedAutoReadKeepFailed}
        onChange={() =>
          updateSettings({
            agentHubFinishedAutoReadKeepFailed: !preferences.finishedAutoReadKeepFailed
          })
        }
      />
      <SettingsSwitchRow
        label={translate(
          'auto.components.settings.ExperimentalPane.agentHub.focusedPaneOutline',
          'Outline the focused terminal'
        )}
        description={translate(
          'auto.components.settings.ExperimentalPane.agentHub.focusedPaneOutlineCopy',
          'A thin blue frame on the pane that has the keyboard, in the workspace and in mirrors: where typing and dictation go.'
        )}
        checked={preferences.focusedPaneOutline}
        onChange={() =>
          updateSettings({ agentHubFocusedPaneOutline: !preferences.focusedPaneOutline })
        }
      />
      <SettingsSwitchRow
        label={translate(
          'auto.components.settings.ExperimentalPane.agentHub.paneQuickReply',
          'Quick reply in the terminal'
        )}
        description={translate(
          'auto.components.settings.ExperimentalPane.agentHub.paneQuickReplyCopy',
          "When a terminal agent asks or needs approval, a card with its options opens over the pane's corner. Esc closes it; the terminal still takes the answer."
        )}
        checked={preferences.paneQuickReply}
        onChange={() => updateSettings({ agentHubPaneQuickReply: !preferences.paneQuickReply })}
      />
      {botsEnabled ? (
        <SurfaceChoiceRow
          settingKey="agentHubInboxOrder"
          label={translate('agentHub.settings.inboxDefault', 'Default inbox')}
          options={[
            { value: 'bots-first', label: translate('agentHub.inbox.side.bots', 'Bots') },
            {
              value: 'agents-first',
              label: translate('agentHub.inbox.side.agents', 'Agents')
            }
          ]}
          updateSettings={updateSettings}
        />
      ) : null}
      <SurfaceSwitchRow
        settingKey="agentHubFoldIdleAgents"
        label={translate('agentHub.settings.foldIdle', 'Fold idle and sleeping agents')}
        updateSettings={updateSettings}
      />
      {botsEnabled ? (
        <SurfaceSwitchRow
          settingKey="agentHubShowBotChatsInAgents"
          label={translate('agentHub.settings.showBotChats', 'Show bot chats in Agents')}
          description={translate(
            'agentHub.settings.showBotChatsCopy',
            'When off, one line at the end of the list opens Bots instead.'
          )}
          updateSettings={updateSettings}
        />
      ) : null}
      <SurfaceSwitchRow
        settingKey="agentHubRememberListState"
        label={translate('agentHub.settings.rememberListState', 'Remember folds and filters')}
        updateSettings={updateSettings}
      />
    </section>
  )
}
