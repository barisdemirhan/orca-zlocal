import { ChevronRight, ListFilter, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { translate } from '@/i18n/i18n'
import { appStoreActions } from '@/store/actions'
import { getWorktreeHostIdentity } from '../../../../shared/worktree/host-qualified-identity'
import { AgentHubListRowView } from './AgentHubListRowView'
import type { AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import type { AgentHubListRow, AgentHubListSectionId } from './agent-hub-list-model'
import { agentHubHostKey, type AgentHubHostFilter } from './use-agent-hub-host-filter'
import { useAgentHubSurfaceSetting } from './use-agent-hub-surface-setting'
import { AgentHubSearchClear } from './AgentHubSearchClear'

export type AgentHubListShow = 'all' | 'bots' | 'agents'

/** A section as the column draws it: the rows it shows, how many it has, and whether it is folded. */
export type AgentHubShownSection = {
  id: AgentHubListSectionId
  total: number
  rows: AgentHubListRow[]
  folded: boolean
  /** Idle rows kept behind "Show N more". */
  hiddenCount: number
}

function sectionLabel(id: AgentHubListSectionId): string {
  switch (id) {
    case 'ask':
      return translate('agentHub.list.section.ask', 'Needs you')
    case 'work':
      return translate('agentHub.list.section.work', 'Working')
    case 'wait':
      return translate('agentHub.list.section.wait', 'Idle')
    case 'sleep':
      return translate('agentHub.list.section.sleep', 'Sleeping')
  }
}

function ViewMenu({
  show,
  onShow,
  host,
  filtersOn,
  onReset,
  open,
  onOpenChange
}: {
  show: AgentHubListShow
  onShow: (show: AgentHubListShow) => void
  host: AgentHubHostFilter
  filtersOn: boolean
  onReset: () => void
  open: boolean
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const showShells = useAgentHubSurfaceSetting('agentHubListShowShells')
  const updateSettings = appStoreActions.updateSettings
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          tabIndex={-1}
          aria-label={translate('agentHub.list.view', 'View')}
          className="relative shrink-0 text-muted-foreground"
        >
          <ListFilter className="size-4" />
          {filtersOn ? (
            <span
              aria-hidden
              className="absolute top-1 right-1 size-1.5 rounded-full bg-agent-question"
            />
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>{translate('agentHub.list.showLabel', 'Show')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={show}
          onValueChange={(value) => {
            if (value === 'all' || value === 'bots' || value === 'agents') {
              onShow(value)
            }
          }}
        >
          <DropdownMenuRadioItem value="all">
            {translate('agentHub.list.show.all', 'All')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="bots">
            {translate('agentHub.list.show.bots', 'Bots')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="agents">
            {translate('agentHub.list.show.agents', 'Agents')}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        {host.options.length >= 2 ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>
              {translate('agentHub.list.computerLabel', 'Computer')}
            </DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={host.value ?? ''}
              onValueChange={(value) => host.onChange(value === '' ? null : value)}
            >
              <DropdownMenuRadioItem value="">
                {translate('agentHub.list.computer.all', 'All computers')}
              </DropdownMenuRadioItem>
              {host.options.map((option) => (
                <DropdownMenuRadioItem key={option.id} value={option.id}>
                  {option.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          checked={showShells}
          onCheckedChange={(checked) => void updateSettings({ agentHubListShowShells: checked })}
        >
          {translate('agentHub.list.showShells', 'Show shell terminals')}
        </DropdownMenuCheckboxItem>
        <DropdownMenuItem onSelect={() => void updateSettings({ agentHubPanelLayout: 'classic' })}>
          {translate('agentHub.list.classicLayout', 'Classic layout')}
        </DropdownMenuItem>
        {filtersOn ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onReset}>
              {translate('agentHub.list.reset', 'Reset')}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The list half of the list layout: search and View on top, then the sectioned rows. */
export function AgentHubListColumn({
  sections,
  query,
  onQueryChange,
  searchRef,
  searching,
  show,
  onShow,
  host,
  hostLabelOf,
  filtersOn,
  onReset,
  viewOpen,
  onViewOpenChange,
  selectedKey,
  workerKeys,
  now,
  context,
  onToggleSection,
  onShowMoreIdle,
  onSelect,
  onJump,
  onMirror,
  onClose
}: {
  sections: AgentHubShownSection[]
  query: string
  onQueryChange: (query: string) => void
  searchRef: React.RefObject<HTMLInputElement | null>
  searching: boolean
  show: AgentHubListShow
  onShow: (show: AgentHubListShow) => void
  host: AgentHubHostFilter
  hostLabelOf: (row: AgentHubListRow) => string | null
  filtersOn: boolean
  onReset: () => void
  viewOpen: boolean
  onViewOpenChange: (open: boolean) => void
  selectedKey: string | null
  workerKeys: ReadonlySet<string>
  now: number
  context: AgentHubInboxEntryContext
  onToggleSection: (id: AgentHubListSectionId) => void
  onShowMoreIdle: () => void
  onSelect: (row: AgentHubListRow) => void
  onJump: (row: AgentHubListRow) => void
  onMirror: (row: AgentHubListRow) => void
  onClose: () => void
}): React.JSX.Element {
  const results = sections.reduce((sum, section) => sum + section.total, 0)
  const noMatch = results === 0 && (searching || filtersOn)
  return (
    <>
      <div className="flex items-center gap-1 px-2.5 pt-2.5 pb-1.5">
        <label className="flex h-8.5 min-w-0 flex-1 items-center gap-2 rounded-lg border border-foreground/[0.08] bg-background pr-1.5 pl-2.5 text-muted-foreground/70 focus-within:border-foreground/20">
          <Search className="size-3.5 shrink-0" />
          <input
            ref={searchRef}
            value={query}
            data-agent-hub-search
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={(event) => {
              // The popover keeps itself open for this Esc (see AgentHubRoot).
              if (event.key === 'Escape' && query) {
                onQueryChange('')
              }
            }}
            placeholder={translate(
              'agentHub.list.searchPlaceholder',
              'Search agents, projects, #number'
            )}
            aria-label={translate('agentHub.list.searchLabel', 'Search agents')}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground/70"
          />
          <AgentHubSearchClear query={query} onQueryChange={onQueryChange} inputRef={searchRef} />
        </label>
        <ViewMenu
          show={show}
          onShow={onShow}
          host={host}
          filtersOn={filtersOn}
          onReset={onReset}
          open={viewOpen}
          onOpenChange={onViewOpenChange}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          tabIndex={-1}
          aria-label={translate('agentHub.list.close', 'Close')}
          className="shrink-0 text-muted-foreground"
          onClick={onClose}
        >
          <X className="size-4" />
        </Button>
      </div>
      <div role="listbox" className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2 scrollbar-sleek">
        {searching ? (
          <div className="px-2 py-1 text-[11px] text-muted-foreground">
            {translate('agentHub.list.results', '{{count}} results', {
              count: results,
              defaultValue_one: '{{count}} result'
            })}
          </div>
        ) : null}
        {noMatch ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-[13px] text-muted-foreground">
            <span>
              {translate('agentHub.list.noMatch', 'No match for “{{query}}”', {
                query: query.trim()
              })}
            </span>
            {filtersOn ? (
              <Button variant="ghost" size="xs" onClick={onReset}>
                {translate('agentHub.list.clearFilters', 'Clear filters')}
              </Button>
            ) : null}
          </div>
        ) : (
          sections.map((section) => {
            if (section.total === 0 && (section.id !== 'ask' || searching)) {
              return null
            }
            return (
              <section key={section.id}>
                <button
                  type="button"
                  tabIndex={-1}
                  aria-expanded={!section.folded}
                  disabled={searching}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onToggleSection(section.id)}
                  className="flex w-full items-center gap-1.5 rounded-md px-2 pt-2.5 pb-1 text-left text-[11px] font-medium text-muted-foreground"
                >
                  <span>{sectionLabel(section.id)}</span>
                  <span className="font-mono text-muted-foreground/70">{section.total}</span>
                  <ChevronRight
                    data-open={!section.folded}
                    className="size-3 transition-transform data-[open=true]:rotate-90 motion-reduce:transition-none"
                  />
                </button>
                {section.total === 0 ? (
                  <div className="px-2 py-1.5 text-[13px] text-muted-foreground">
                    {translate('agentHub.list.nobodyNeedsYou', 'Nobody needs you')}
                  </div>
                ) : null}
                {section.folded
                  ? null
                  : section.rows.map((row) => (
                      <AgentHubListRowView
                        key={row.key}
                        row={row}
                        selected={row.key === selectedKey}
                        isWorker={row.terminal !== null && workerKeys.has(row.key)}
                        hostLabel={hostLabelOf(row)}
                        now={now}
                        context={context}
                        onSelect={onSelect}
                        onJump={onJump}
                        onMirror={onMirror}
                      />
                    ))}
                {!section.folded && section.hiddenCount > 0 ? (
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={onShowMoreIdle}
                    className="w-full rounded-md px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-accent"
                  >
                    {translate('agentHub.list.showMore', 'Show {{count}} more', {
                      count: section.hiddenCount
                    })}
                  </button>
                ) : null}
              </section>
            )
          })
        )}
      </div>
    </>
  )
}

/** The machine a row runs on, for the host filter. */
export function agentHubListRowHost(row: AgentHubListRow): string | null {
  const worktree = row.terminal?.worktree ?? row.thread?.worktree
  return worktree ? agentHubHostKey(worktree) : null
}

/** The host-qualified identity of a row's worktree, which keys the host labels. */
export function agentHubListRowWorktreeKey(row: AgentHubListRow): string | null {
  const worktree = row.terminal?.worktree ?? row.thread?.worktree
  return worktree ? getWorktreeHostIdentity(worktree) : null
}
