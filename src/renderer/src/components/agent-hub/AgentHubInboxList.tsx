import { CheckCheck } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { AgentHubAwayAnswers } from './AgentHubAwayAnswers'
import { AgentHubInboxSection } from './AgentHubInboxSection'
import { AgentHubInboxAnswered, type AgentHubInboxRunning } from './AgentHubInboxSenderCard'
import type { AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import { showAgentHubHiddenEntries, type AgentHubInboxModel } from './agent-hub-inbox-model'
import type { AgentHubInboxView } from './use-agent-hub-inbox-view'
import type { AgentHubInboxUndo } from './use-agent-hub-inbox-undo'

export function AgentHubInboxList({
  model,
  view,
  context,
  running,
  marked
}: {
  model: AgentHubInboxModel
  view: AgentHubInboxView
  context: AgentHubInboxEntryContext
  running?: AgentHubInboxRunning
  marked?: AgentHubInboxUndo
}): React.JSX.Element {
  const inNeedsYou = view.mode === 'needs-you'
  const inResults = view.mode === 'results'
  const hidden = inNeedsYou ? model.hiddenEntries.filter((entry) => entry.side === view.side) : []
  const answeredRows = inNeedsYou ? view.ghosts.filter((entry) => entry.side === view.side) : []
  const empty = view.rows.length === 0 && answeredRows.length === 0
  // A sender with nothing left has no card, so its "Answered" stands on its own.
  const carded = new Set(view.cards.flatMap((card) => card.groups.map(({ key }) => key)))
  return (
    <>
      {view.rows.length > 0 ? (
        <AgentHubInboxSection view={view} context={context} running={running} />
      ) : inResults || !empty ? null : (
        <div className="flex flex-col items-center gap-1 px-2.5 pt-5.5 pb-4.5 text-center text-xs text-muted-foreground">
          <CheckCheck className="mb-1 size-5 text-status-success" />
          {inNeedsYou
            ? translate('agentHub.inbox.emptyTitle', 'Nobody is waiting on you')
            : translate('agentHub.inbox.noSuggestions', 'No suggestions')}
        </div>
      )}
      {answeredRows
        .filter((row) => !carded.has(row.groupKey))
        .map((row) => (
          <AgentHubInboxAnswered key={row.id} name={row.name} />
        ))}
      {inResults ? (
        <AgentHubAwayAnswers
          side={view.side}
          botsActive={model.botsActive}
          presentationOf={context.presentationOf}
          empty={empty}
        />
      ) : null}
      {hidden.length > 0 ? (
        <button
          type="button"
          data-agent-hub-hidden-cards
          onClick={() => showAgentHubHiddenEntries(hidden)}
          className="mt-1.5 w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground"
        >
          {translate('agentHub.inbox.hidden', '{{value0}} hidden · Show', {
            value0: hidden.length
          })}
        </button>
      ) : null}
      {marked && marked.count > 0 ? (
        <div
          role="status"
          className="mt-1.5 flex items-center gap-1.5 px-2.5 py-1 text-xs text-muted-foreground"
        >
          <span>
            {translate('agentHub.inbox.markedRead', '{{value0}} marked read', {
              value0: marked.count
            })}
          </span>
          <span aria-hidden>·</span>
          <button
            type="button"
            tabIndex={-1}
            onClick={marked.undo}
            className="font-medium text-foreground hover:underline"
          >
            {translate('agentHub.inbox.undo', 'Undo')}
          </button>
        </div>
      ) : null}
    </>
  )
}
