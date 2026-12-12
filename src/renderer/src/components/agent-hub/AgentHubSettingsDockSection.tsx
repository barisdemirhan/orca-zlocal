import { translate } from '@/i18n/i18n'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  SettingsRow,
  SettingsSegmentedControl,
  SettingsSubsectionHeader,
  SettingsSwitchRow
} from '../settings/form-controls/SettingsFormControls'
import type { AgentHubSettingsSectionProps } from './agent-hub-settings-section-props'
import type {
  AgentHubDockEdge,
  AgentHubDockSize,
  AgentHubPlacement
} from '../../../../shared/agent-hub-settings'
import { SurfaceChoiceRow } from './AgentHubSettingsSurfaceRows'
import { useBotsEnabled } from '@/lib/bot-catalog'
import {
  AGENT_HUB_DOCK_EDGES,
  AGENT_HUB_DOCK_SIZES,
  agentHubDockEdgeLabel,
  agentHubDockSizeLabel
} from './AgentHubDockMenu'
import { isAgentHubDockOffCenter } from './agent-hub-dock-geometry'

export function AgentHubSettingsDockSection({
  preferences,
  updateSettings
}: AgentHubSettingsSectionProps): React.JSX.Element {
  const botsEnabled = useBotsEnabled()
  return (
    <section className="space-y-3">
      <SettingsSubsectionHeader title={translate('auto.agentHub.settings.dock', 'Dock')} />
      <SettingsRow
        label={translate(
          'auto.components.settings.ExperimentalPane.agentHub.placement',
          'Show the hub as'
        )}
        description={translate(
          'auto.components.settings.ExperimentalPane.agentHub.placementCopy',
          'A dock you can drag onto the status bar or a window edge, or an item in the status bar.'
        )}
        control={
          <SettingsSegmentedControl<AgentHubPlacement>
            value={preferences.placement}
            onChange={(value) => updateSettings({ agentHubPlacement: value })}
            ariaLabel={translate(
              'auto.components.settings.ExperimentalPane.agentHub.placement',
              'Show the hub as'
            )}
            options={[
              {
                value: 'dock',
                label: translate('auto.components.settings.ExperimentalPane.agentHub.dock', 'Dock')
              },
              {
                value: 'status-bar',
                label: translate(
                  'auto.components.settings.ExperimentalPane.agentHub.statusBar',
                  'Status bar'
                )
              }
            ]}
          />
        }
      />
      {preferences.placement === 'dock' ? (
        <SettingsRow
          label={translate('agentHub.dock.position', 'Position')}
          control={
            <div className="flex items-center gap-2">
              {isAgentHubDockOffCenter(preferences.dockPosition) ? (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    updateSettings({
                      agentHubDockPosition: { edge: preferences.dockPosition.edge, offset: 0.5 }
                    })
                  }
                >
                  {translate('agentHub.dock.center', 'Center')}
                </Button>
              ) : null}
              <Select
                value={preferences.dockPosition.edge}
                onValueChange={(value) => {
                  const edge = AGENT_HUB_DOCK_EDGES.find((candidate) => candidate === value)
                  if (edge) {
                    updateSettings({ agentHubDockPosition: { edge, offset: 0.5 } })
                  }
                }}
              >
                <SelectTrigger
                  size="sm"
                  className="w-48 max-w-full"
                  aria-label={translate('agentHub.dock.position', 'Position')}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AGENT_HUB_DOCK_EDGES.map((edge: AgentHubDockEdge) => (
                    <SelectItem key={edge} value={edge}>
                      {agentHubDockEdgeLabel(edge)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        />
      ) : null}
      {preferences.placement === 'dock' ? (
        <SettingsRow
          label={translate(
            'auto.components.settings.ExperimentalPane.agentHub.dockSize',
            'Dock size'
          )}
          control={
            <SettingsSegmentedControl<AgentHubDockSize>
              value={preferences.dockSize}
              size="sm"
              onChange={(value) => updateSettings({ agentHubDockSize: value })}
              ariaLabel={translate(
                'auto.components.settings.ExperimentalPane.agentHub.dockSize',
                'Dock size'
              )}
              options={AGENT_HUB_DOCK_SIZES.map((value) => ({
                value,
                label: agentHubDockSizeLabel(value)
              }))}
            />
          }
        />
      ) : null}
      {preferences.placement === 'dock' ? (
        <SettingsSwitchRow
          label={translate(
            'auto.components.settings.ExperimentalPane.agentHub.autoHide',
            'Hide the dock while no agent is active'
          )}
          description={translate(
            'auto.components.settings.ExperimentalPane.agentHub.autoHideCopy',
            'It comes back as soon as an agent starts working, asks something, or finishes.'
          )}
          checked={preferences.dockAutoHide}
          onChange={() => updateSettings({ agentHubDockAutoHide: !preferences.dockAutoHide })}
        />
      ) : null}
      {botsEnabled ? (
        <SurfaceChoiceRow
          settingKey="agentHubDockCounters"
          label={translate('agentHub.settings.dockCounters', 'Counters')}
          options={[
            {
              value: 'agents',
              label: translate('agentHub.settings.countersAgents', 'Agents only')
            },
            {
              value: 'agents-and-bots',
              label: translate('agentHub.settings.countersAgentsAndBots', 'Agents and bots')
            }
          ]}
          updateSettings={updateSettings}
        />
      ) : null}
    </section>
  )
}
