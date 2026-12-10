import { CheckCheck } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { AgentHubAwayAnswers } from './AgentHubAwayAnswers'
import { AgentHubInboxSection } from './AgentHubInboxSection'
import type { AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import { showAgentHubHiddenEntries, type AgentHubInboxModel } from './agent-hub-inbox-model'
import type { AgentHubInboxView } from './use-agent-hub-inbox-view'

export function AgentHubInboxList({
  model,
  view,
  context
}: {
  model: AgentHubInboxModel
  view: AgentHubInboxView
  context: AgentHubInboxEntryContext
}): React.JSX.Element {
  const inNeedsYou = view.mode === 'needs-you'
  const inResults = view.mode === 'results'
  const hidden = inNeedsYou ? model.hiddenEntries.filter((entry) => entry.side === view.side) : []
  const answeredRows = inNeedsYou ? view.ghosts.filter((entry) => entry.side === view.side) : []
  const empty = view.rows.length === 0 && answeredRows.length === 0
  return (
    <>
      {view.rows.length > 0 ? (
        <AgentHubInboxSection view={view} context={context} />
      ) : inResults || !empty ? null : (
        <div className="flex flex-col items-center gap-1 px-2.5 pt-5.5 pb-4.5 text-center text-xs text-muted-foreground">
          <CheckCheck className="mb-1 size-5 text-status-success" />
          {inNeedsYou
            ? translate('agentHub.inbox.emptyTitle', 'Nobody is waiting on you')
            : translate('agentHub.inbox.noSuggestions', 'No suggestions')}
        </div>
      )}
      {answeredRows.map((row) => (
        <div
          key={row.id}
          data-agent-hub-answered
          className="px-2 py-1.5 text-xs text-status-success"
        >
          {translate('agentHub.inbox.answeredBy', 'Answered · {{name}}', { name: row.name })}
        </div>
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
    </>
  )
}
