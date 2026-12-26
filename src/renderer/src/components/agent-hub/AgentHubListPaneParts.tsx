import { translate } from '@/i18n/i18n'
import { formatShortTimeAgo } from '../../../../shared/time-format/short-time-ago'
import { AgentHubPaneSleepAction } from './AgentHubPaneSleepAction'
import { HubStateIndicator } from './AgentHubStateMarks'
import { agentHubIndicatorKind, agentHubStateSince } from './agent-hub-lists'
import { agentHubStateWord } from './agent-hub-copy'
import { paneTargetFromTerminalRow } from './agent-hub-pane-target'
import type { AgentHubTerminalRow } from './agent-hub-terminal-tree'

export function AgentHubListPaneWorkers({
  workers,
  now,
  onSelectKey
}: {
  workers: AgentHubTerminalRow[]
  now: number
  onSelectKey: (key: string) => void
}): React.JSX.Element {
  return (
    <section className="flex flex-col gap-0.5">
      <h4 className="pb-0.5 text-xs font-semibold text-foreground">
        {translate('agentHub.list.workers', 'Workers {{count}}', { count: workers.length })}
      </h4>
      {workers.map((worker) => {
        const since = worker.thread ? agentHubStateSince(worker.thread) : 0
        return (
          <button
            key={worker.key}
            type="button"
            onClick={() => onSelectKey(worker.key)}
            className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs hover:bg-accent"
          >
            <HubStateIndicator
              kind={worker.thread ? agentHubIndicatorKind(worker.thread) : 'idle'}
            />
            <span className="min-w-0 flex-1 truncate font-medium">{worker.title}</span>
            <span className="shrink-0 text-muted-foreground">
              {agentHubStateWord(worker.thread)}
            </span>
            {since ? (
              <span className="shrink-0 text-muted-foreground">
                {formatShortTimeAgo(since, now)}
              </span>
            ) : null}
          </button>
        )
      })}
    </section>
  )
}

export function AgentHubListPaneSleeping({ row }: { row: AgentHubTerminalRow }): React.JSX.Element {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="min-w-0 flex-1">
        {translate('agentHub.list.sleepingNote', 'Sleeping. Waking keeps where it left off.')}
      </span>
      <AgentHubPaneSleepAction target={paneTargetFromTerminalRow(row)} />
    </div>
  )
}
