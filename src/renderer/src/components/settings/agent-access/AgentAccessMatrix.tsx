import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { SettingsSegmentedControl } from '../form-controls/SettingsFormControls'
import type {
  AgentSettingsAccess,
  AgentSettingsAccessLevel,
  AgentSettingsActorKind,
  AgentSettingsGroupId
} from '../../../../../shared/agent-settings-access/agent-settings-access'
import { groupCopy, levelOptions } from './agent-access-copy'
import { AGENT_SETTINGS_GROUPS, columnLevel, keyLabelsForGroup } from './agent-access-model'

type Props = {
  access: AgentSettingsAccess
  onChange: (
    group: AgentSettingsGroupId,
    actor: AgentSettingsActorKind,
    level: AgentSettingsAccessLevel
  ) => void
}

export function AgentAccessMatrix({ access, onChange }: Props): React.JSX.Element {
  const t = useTranslate()
  const copy = groupCopy(t)
  const options = levelOptions(t)
  const [open, setOpen] = useState<ReadonlySet<AgentSettingsGroupId>>(new Set())
  const toggle = (group: AgentSettingsGroupId): void =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (!next.delete(group)) {
        next.add(group)
      }
      return next
    })
  const agentsLabel = t('agentAccess.column.agents', 'Agents')
  const botsLabel = t('agentAccess.column.bots', 'Bots')

  return (
    <div className="divide-y divide-border">
      {AGENT_SETTINGS_GROUPS.map((group) => {
        const expanded = open.has(group)
        const keys = keyLabelsForGroup(group)
        return (
          <div key={group} className="py-3">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
              <div className="min-w-0 grow basis-48">
                <div className="text-sm font-medium">{copy[group].name}</div>
                <p className="text-xs text-muted-foreground">{copy[group].description}</p>
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => toggle(group)}
                  className="mt-1 inline-flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <ChevronRight
                    className={cn('size-3 transition-transform', expanded && 'rotate-90')}
                  />
                  {expanded
                    ? t('agentAccess.keys.hide', 'Hide keys')
                    : t('agentAccess.keys.show', 'Show keys')}
                </button>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                {(['agent', 'bot'] as const).map((actor) => (
                  <div key={actor} className="space-y-1">
                    <div className="text-[11px] text-muted-foreground">
                      {actor === 'agent' ? agentsLabel : botsLabel}
                    </div>
                    <SettingsSegmentedControl
                      size="sm"
                      value={columnLevel(access, group, actor)}
                      options={options}
                      ariaLabel={`${copy[group].name}, ${actor === 'agent' ? agentsLabel : botsLabel}`}
                      onChange={(level) => onChange(group, actor, level)}
                    />
                  </div>
                ))}
              </div>
            </div>
            {expanded ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {keys.map((label) => (
                  <li
                    key={label}
                    className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
                  >
                    {label}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
