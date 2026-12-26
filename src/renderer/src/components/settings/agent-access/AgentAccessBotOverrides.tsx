import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useBots } from '@/lib/bot-catalog'
import { BotAvatar } from '../../bots/avatars/BotAvatar'
import { SettingsSegmentedControl } from '../form-controls/SettingsFormControls'
import {
  resolveAgentSettingsAccess,
  type AgentSettingsAccess,
  type AgentSettingsAccessLevel,
  type AgentSettingsGroupId
} from '../../../../../shared/agent-settings-access/agent-settings-access'
import { groupCopy, levelOptions } from './agent-access-copy'
import { AGENT_SETTINGS_GROUPS } from './agent-access-model'

type Props = {
  access: AgentSettingsAccess
  onChange: (
    botId: string,
    group: AgentSettingsGroupId,
    level: AgentSettingsAccessLevel | null
  ) => void
}

const SAME = 'same'

export function AgentAccessBotOverrides({ access, onChange }: Props): React.JSX.Element {
  const t = useTranslate()
  const bots = useBots()
  const copy = groupCopy(t)
  const [openId, setOpenId] = useState<string | null>(null)
  const options = [
    { value: SAME, label: t('agentAccess.override.same', 'Same as Bots') },
    ...levelOptions(t)
  ]

  if (bots.length === 0) {
    return (
      <p className="py-3 text-xs text-muted-foreground">
        {t('agentAccess.override.empty', 'No bots yet. Overrides appear here once you add one.')}
      </p>
    )
  }
  return (
    <div className="divide-y divide-border">
      {bots.map((bot) => {
        const overrides = access.botOverrides?.[bot.id] ?? {}
        const count = Object.keys(overrides).length
        const expanded = openId === bot.id
        return (
          <div key={`${bot.hostId}:${bot.id}`} className="py-2">
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setOpenId(expanded ? null : bot.id)}
              className="flex w-full items-center gap-2 text-left"
            >
              <ChevronRight
                className={cn(
                  'size-3.5 text-muted-foreground transition-transform',
                  expanded && 'rotate-90'
                )}
              />
              <BotAvatar bot={bot} className="size-5 shrink-0" />
              <span className="min-w-0 grow truncate text-sm">{bot.name}</span>
              <span className="text-xs text-muted-foreground">
                {count > 0
                  ? t('agentAccess.override.count', '{{value0}} overrides', {
                      value0: count
                    })
                  : t('agentAccess.override.none', 'Same as Bots')}
              </span>
            </button>
            {expanded ? (
              <div className="mt-2 space-y-2 pl-6">
                {AGENT_SETTINGS_GROUPS.map((group) => (
                  <div key={group} className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 text-xs">
                      <span>{copy[group].name}</span>
                      {overrides[group] ? null : (
                        <span className="ml-1.5 text-muted-foreground">
                          {
                            levelOptions(t).find(
                              (option) =>
                                option.value ===
                                resolveAgentSettingsAccess(
                                  access,
                                  { kind: 'bot', botId: bot.id },
                                  group
                                )
                            )?.label
                          }
                        </span>
                      )}
                    </div>
                    <SettingsSegmentedControl
                      size="sm"
                      value={overrides[group] ?? SAME}
                      options={options}
                      ariaLabel={`${bot.name}, ${copy[group].name}`}
                      onChange={(value) =>
                        onChange(
                          bot.id,
                          group,
                          value === SAME ? null : (value as AgentSettingsAccessLevel)
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
