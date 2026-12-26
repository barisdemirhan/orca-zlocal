import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type {
  AgentSettingsAllowanceEntry,
  AgentSettingsGroupId
} from '../../../../../shared/agent-settings-access/agent-settings-access'
import { groupCopy } from './agent-access-copy'

export function AgentAccessAllowances({
  allowances,
  onRevoke
}: {
  allowances: AgentSettingsAllowanceEntry[]
  onRevoke: (botId: string, group: AgentSettingsGroupId) => Promise<void>
}): React.JSX.Element {
  const t = useTranslate()
  const copy = groupCopy(t)
  return (
    <ul className="divide-y divide-border">
      {allowances.map((item) => (
        <li
          key={`${item.botId}:${item.group}`}
          className="flex items-center justify-between gap-3 py-2"
        >
          <div className="min-w-0 truncate text-sm">
            <span className="font-medium">{item.botName}</span>
            <span className="text-muted-foreground"> · {copy[item.group].name}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => void onRevoke(item.botId, item.group)}
          >
            {t('agentAccess.allowances.remove', 'Remove')}
          </Button>
        </li>
      ))}
    </ul>
  )
}
