import { useTranslate } from '@/i18n/use-translate'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { normalizeAgentSettingsAccess } from '../../../../../shared/agent-settings-access/agent-settings-access'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { AgentAccessAllowances } from './AgentAccessAllowances'
import { AgentAccessBotOverrides } from './AgentAccessBotOverrides'
import { AgentAccessLocked } from './AgentAccessLocked'
import { AgentAccessLog } from './AgentAccessLog'
import { AgentAccessMatrix } from './AgentAccessMatrix'
import { withBotOverride, withColumnLevel } from './agent-access-model'
import { useAgentSettingsLog } from './use-agent-settings-log'

export function AgentAccessPane({
  settings,
  updateSettings
}: {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
}): React.JSX.Element {
  const t = useTranslate()
  const access = normalizeAgentSettingsAccess(settings.agentSettingsAccess)
  const log = useAgentSettingsLog()
  return (
    <div className="space-y-6">
      <SettingsGroup
        title={t('agentAccess.matrix.title', 'What agents and bots may change')}
        description={t(
          'agentAccess.matrix.description',
          'Through the orca settings and orca bot set commands. Free applies at once, Ask me sends you an approval card first, Off refuses.'
        )}
      >
        <AgentAccessMatrix
          access={access}
          onChange={(group, actor, level) =>
            updateSettings({ agentSettingsAccess: withColumnLevel(access, group, actor, level) })
          }
        />
        <AgentAccessLocked />
      </SettingsGroup>
      <SettingsGroup
        title={t('agentAccess.override.title', 'Bot exceptions')}
        description={t(
          'agentAccess.override.description',
          'Give one bot different levels than the Bots column.'
        )}
      >
        <AgentAccessBotOverrides
          access={access}
          onChange={(botId, group, level) =>
            updateSettings({
              agentSettingsAccess: withBotOverride(access, botId, group, level)
            })
          }
        />
      </SettingsGroup>
      {log.allowances.length > 0 ? (
        <SettingsGroup
          title={t('agentAccess.allowances.title', 'Always allowed')}
          description={t(
            'agentAccess.allowances.hint',
            'Groups you chose "Approve and always allow" for on a bot\'s approval card. Remove one and that bot asks again.'
          )}
        >
          <AgentAccessAllowances allowances={log.allowances} onRevoke={log.revokeAllowance} />
        </SettingsGroup>
      ) : null}
      <SettingsGroup title={t('agentAccess.log.title', 'Recent changes')}>
        <AgentAccessLog log={log} />
      </SettingsGroup>
    </div>
  )
}
