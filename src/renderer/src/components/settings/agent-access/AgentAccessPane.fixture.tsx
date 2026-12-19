import { defineFixture } from '../../../component-fixtures/component-fixture'
import { fixtureCos } from '../../../component-fixtures/fixture-bot-panel'
import { stubBots } from '../../../component-fixtures/fixture-bots'
import { getDefaultSettings } from '../../../../../shared/orca-profiles/constants'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { useAppStore } from '@/store'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { SettingsSection } from '../section-layout/SettingsSection'
import { AgentAccessPane } from './AgentAccessPane'

const NOW = 1_780_000_000_000

function Pane(): React.JSX.Element | null {
  const settings = useAppStoreKey('settings')
  if (!settings) {
    return null
  }
  const updateSettings = (updates: Partial<GlobalSettings>): void => {
    useAppStore.setState({ settings: { ...settings, ...updates } })
  }
  return (
    <div className="settings-view-shell px-4">
      <SettingsSection
        id="agentAccess"
        title="Agent access"
        description="Which settings may change."
        forceVisible
      >
        <AgentAccessPane settings={settings} updateSettings={updateSettings} />
      </SettingsSection>
    </div>
  )
}

export const overview = defineFixture({
  width: 784,
  store: {
    settings: {
      ...getDefaultSettings('/Users/test'),
      agentSettingsAccess: { groups: { cleanup: { bot: 'off' } } }
    }
  },
  setup: () =>
    stubBots([{ ...fixtureCos, name: 'Hoshi Pars' }], undefined, {
      results: {
        'agentSettings.log': {
          allowances: [{ botId: 'x', botName: 'Hoshi Pars', group: 'notify', at: NOW - 3_600_000 }],
          changes: [
            {
              id: 'a',
              at: NOW,
              key: 'agentHub.dockCounters',
              label: 'Dock counters',
              actor: { kind: 'agent', name: 'Claude' },
              before: 'agents',
              after: 'agents-and-bots',
              via: 'free'
            },
            {
              id: 'b',
              at: NOW - 600_000,
              key: 'bot.model',
              label: 'Bot model',
              actor: { kind: 'bot', botId: 'x', name: 'Hoshi Pars' },
              before: 'sonnet',
              after: 'opus',
              via: 'approved',
              undone: true
            }
          ]
        }
      }
    }),
  interact: (frame) => {
    frame.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')?.click()
  },
  render: () => <Pane />
})
