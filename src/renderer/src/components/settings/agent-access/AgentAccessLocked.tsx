import { Lock } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { AGENT_SETTINGS_LOCKED } from '../../../../../shared/agent-settings-access/agent-settings-keys'
import { lockedLabels } from './agent-access-copy'

export function AgentAccessLocked(): React.JSX.Element {
  const t = useTranslate()
  const labels = lockedLabels(t)
  return (
    <div className="py-3">
      <div className="flex items-center gap-1.5 text-sm font-medium">
        <Lock className="size-3.5 text-muted-foreground" />
        {t('agentAccess.locked.title', 'Always locked')}
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {t(
          'agentAccess.locked.description',
          'These widen what an agent can reach, so no agent or bot can change them. Only you can, here in the desktop app.'
        )}
      </p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {AGENT_SETTINGS_LOCKED.map((entry) => (
          <li
            key={entry.key}
            className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
          >
            <Lock className="size-2.5" />
            {labels[entry.key] ?? entry.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
