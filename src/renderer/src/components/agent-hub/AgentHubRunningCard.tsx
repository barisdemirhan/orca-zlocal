import { HubCollapse, HubFoldChevron } from './AgentHubFold'

/** A collapsible project or bot card of the Running tab, headed like the Agents tab's groups. */
export function AgentHubRunningCard({
  open,
  selected,
  onToggle,
  heading,
  summary,
  preview,
  children
}: {
  open: boolean
  selected: boolean
  onToggle: () => void
  heading: React.ReactNode
  summary: string
  /** The folded card's one line: its longest-running item. */
  preview: string | null
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="mt-1">
      <div
        role="option"
        aria-selected={selected}
        aria-expanded={open}
        data-selected={selected}
        data-agent-hub-row
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg bg-foreground/[0.03] px-2 py-2 text-xs font-semibold text-foreground/85 select-none hover:bg-foreground/[0.05] data-[selected=true]:bg-accent"
      >
        <HubFoldChevron open={open} className="size-3.5 text-muted-foreground/70" />
        {heading}
        <span className="ml-auto min-w-0 shrink truncate pl-2 font-normal text-muted-foreground">
          {summary}
        </span>
      </div>
      {!open && preview ? (
        <p className="truncate pt-1 pr-2 pl-7 text-xs text-muted-foreground">{preview}</p>
      ) : null}
      <HubCollapse open={open}>
        <div className="pt-0.5">{children}</div>
      </HubCollapse>
    </section>
  )
}
