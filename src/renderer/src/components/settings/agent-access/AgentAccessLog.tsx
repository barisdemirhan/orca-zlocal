import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import type { AgentSettingsLogState } from './use-agent-settings-log'
import type { AgentSettingsChangeEntry } from '../../../../../shared/agent-settings-access/agent-settings-access'

function formatValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '—'
  }
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return text.length > 40 ? `${text.slice(0, 39)}…` : text
}

function ChangeRow({
  entry,
  onUndo
}: {
  entry: AgentSettingsChangeEntry
  onUndo: (id: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const who =
    entry.actor.name ??
    (entry.actor.kind === 'bot'
      ? t('agentAccess.log.bot', 'Bot')
      : t('agentAccess.log.agent', 'Agent'))
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(
    entry.at
  )
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0 text-sm">
        <div className="truncate">
          <span className="font-medium">{who}</span>
          <span className="text-muted-foreground"> · {entry.label}</span>
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {formatValue(entry.before)} → {formatValue(entry.after)} · {time}
          {entry.via === 'approved' ? ` · ${t('agentAccess.log.approved', 'approved')}` : ''}
        </div>
      </div>
      {entry.undone ? (
        <span className="shrink-0 text-xs text-muted-foreground">
          {t('agentAccess.log.undone', 'Undone')}
        </span>
      ) : (
        <Button type="button" variant="outline" size="xs" onClick={() => onUndo(entry.id)}>
          {t('agentAccess.log.undo', 'Undo')}
        </Button>
      )}
    </li>
  )
}

export function AgentAccessLog({
  log: { changes, failed, loaded, undo }
}: {
  log: AgentSettingsLogState
}): React.JSX.Element {
  const t = useTranslate()
  if (failed && changes.length === 0) {
    return (
      <p className="py-3 text-xs text-muted-foreground">
        {t('agentAccess.log.unavailable', 'Recent changes are unavailable right now.')}
      </p>
    )
  }
  if (loaded && changes.length === 0) {
    return (
      <p className="py-3 text-xs text-muted-foreground">
        {t('agentAccess.log.empty', 'Nothing has changed yet.')}
      </p>
    )
  }
  return (
    <ul className="divide-y divide-border">
      {changes.map((entry) => (
        <ChangeRow key={entry.id} entry={entry} onUndo={(id) => void undo(id)} />
      ))}
    </ul>
  )
}
