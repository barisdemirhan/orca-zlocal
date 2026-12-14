import { ArrowUpDown, ListChecks } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { AgentHubInboxSideSwitch } from './AgentHubInboxSideSwitch'
import type { AgentHubInboxModel } from './agent-hub-inbox-model'
import type { AgentHubInboxView } from './use-agent-hub-inbox-view'
import type { AgentHubInboxSort } from './agent-hub-inbox-groups'
import {
  updateAgentHubPanelListState,
  useAgentHubPanelListState
} from './agent-hub-panel-list-state'
import type { AgentHubInboxMode } from './agent-hub-panel-list-state'

function SubButton({
  children,
  onClick,
  label
}: {
  children: React.ReactNode
  onClick?: () => void
  label?: string
}): React.JSX.Element {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      onClick={onClick}
      className="flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs whitespace-nowrap text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
    >
      {children}
    </button>
  )
}

function SortGroup({
  label,
  value,
  onChange
}: {
  label: string
  value: AgentHubInboxSort
  onChange: (value: AgentHubInboxSort) => void
}): React.JSX.Element {
  return (
    <>
      <DropdownMenuLabel>{label}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={value}
        onValueChange={(next) => onChange(next as AgentHubInboxSort)}
      >
        <DropdownMenuRadioItem value="longest">
          {translate('agentHub.inbox.sort.longest', 'Waiting longest')}
        </DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="newest">
          {translate('agentHub.inbox.sort.newest', 'Newest')}
        </DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    </>
  )
}

/** Under the tabs on the Inbox: box order, the answer queue, mark all read and sorting. */
export function AgentHubInboxSubHeader({
  model,
  view,
  finishedKeys,
  onMarkRead
}: {
  model: AgentHubInboxModel
  view: AgentHubInboxView
  finishedKeys: string[]
  onMarkRead: (paneKeys: string[]) => void
}): React.JSX.Element {
  const { sortOrder, sortWithin } = useAgentHubPanelListState()
  const groups = model.boxes.find((box) => box.side === view.side)?.groups ?? []
  const failed = groups.reduce((sum, group) => sum + group.fails.length, 0)
  const unread = groups.reduce((sum, group) => sum + group.results.length, failed)
  const modes: { value: AgentHubInboxMode; label: string }[] = [
    { value: 'needs-you', label: translate('agentHub.inbox.needsYou', 'Needs you') },
    { value: 'results', label: translate('agentHub.inbox.resultsTab', 'Results') }
  ]
  if (view.side === 'bots') {
    modes.push({
      value: 'suggestions',
      label: translate('agentHub.inbox.suggestionsTab', 'Suggestions')
    })
  }
  return (
    <div
      data-agent-hub-inbox-subheader
      className="@container px-3.5 pb-1.5 text-xs text-muted-foreground"
    >
      {model.botsActive ? (
        <AgentHubInboxSideSwitch
          side={view.side}
          botAsks={model.counts.botAsks}
          agentAsks={model.counts.agentAsks}
          onChoice={view.selectSide}
        />
      ) : null}
      <div className="flex flex-wrap items-center gap-x-1 pt-1">
        <div
          className="flex gap-0.5"
          role="group"
          aria-label={translate('agentHub.inbox.view', 'Inbox view')}
        >
          {modes.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={view.mode === value}
              onClick={() => view.selectMode(value)}
              className="rounded-md px-1.5 py-1 hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
            >
              {label}
              {value === 'results' && unread > 0 ? ` ${unread}` : null}
              {value === 'results' && failed > 0 ? (
                <span className="text-destructive">
                  {' · '}
                  {translate('agentHub.inbox.failedCount', '{{value0}} failed', { value0: failed })}
                </span>
              ) : null}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        {view.mode === 'needs-you' && view.rows.length > 0 ? (
          <SubButton onClick={view.startQueue}>
            <ListChecks aria-hidden className="size-3.5" />
            {translate('agentHub.inbox.answerQueue', 'Answer queue')}
          </SubButton>
        ) : null}
        {view.mode === 'results' && finishedKeys.length > 0 ? (
          <SubButton onClick={() => onMarkRead(finishedKeys)}>
            {translate('agentHub.inbox.markAllRead', 'Mark all read')}
          </SubButton>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SubButton label={translate('agentHub.inbox.sort.label', 'Sort')}>
              <ArrowUpDown aria-hidden className="size-3.5" />
              <span className="@max-[420px]:hidden">
                {translate('agentHub.inbox.sort.label', 'Sort')}
              </span>
            </SubButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <SortGroup
              label={translate('agentHub.inbox.sort.order', 'Order')}
              value={sortOrder}
              onChange={(value) => updateAgentHubPanelListState({ sortOrder: value })}
            />
            <DropdownMenuSeparator />
            <SortGroup
              label={translate('agentHub.inbox.sort.within', 'Within')}
              value={sortWithin}
              onChange={(value) => updateAgentHubPanelListState({ sortWithin: value })}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
