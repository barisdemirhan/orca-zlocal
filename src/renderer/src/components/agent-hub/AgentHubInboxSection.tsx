import { AgentHubInboxSenderRow } from './AgentHubInboxSenderRow'
import type { AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import type { AgentHubInboxView } from './use-agent-hub-inbox-view'

export function AgentHubInboxSection({
  view,
  context
}: {
  view: AgentHubInboxView
  context: AgentHubInboxEntryContext
}): React.JSX.Element {
  return (
    <section
      data-agent-hub-box={view.side}
      className="mb-2 rounded-xl border border-foreground/[0.07] bg-foreground/[0.015] p-1.5"
    >
      {view.rows.map((row) => (
        <AgentHubInboxSenderRow
          key={row.entry.id}
          row={row}
          selected={view.selectedKey === row.entry.id}
          open={view.expandedKey === row.entry.id}
          onToggle={() => view.toggle(row.entry.id)}
          context={context}
          controlRef={view.expandedKey === row.entry.id ? view.controlRef : null}
        />
      ))}
    </section>
  )
}
