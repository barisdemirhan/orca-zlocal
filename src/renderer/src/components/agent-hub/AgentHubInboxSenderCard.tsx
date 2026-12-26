import { Folder, MoreHorizontal } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { cn } from '@/lib/class-names'
import { botRefKey } from '@/lib/bot-hosts'
import { useBotHostOffline } from '@/lib/bot-host-views'
import { BotAvatar } from '../bots/avatars/BotAvatar'
import { useBotHostLabel } from '../bots/use-bot-host-label'
import type { Bot } from '../../../../shared/bot-types'
import { AgentHubBotOriginGlyph, originLabel } from './AgentHubBotMark'
import type { AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import { HubCollapse, HubFoldChevron } from './AgentHubFold'
import { AgentHubInboxItemRow } from './AgentHubInboxItemRow'
import { AgentHubInboxSuggestionRow } from './AgentHubInboxSuggestionRow'
import { AgentHubInboxContextMenu, AgentHubInboxMoreMenu } from './AgentHubInboxMenu'
import { AgentHubInboxTime } from './AgentHubInboxParts'
import { agentHubInboxSenderMenu, agentHubInboxSenderMuteKey } from './agent-hub-inbox-menus'
import { agentHubInboxEntryGist, agentHubInboxSender } from './agent-hub-inbox-sender'
import type { AgentHubInboxSenderCard as Card } from './agent-hub-inbox-sender-cards'
import { useAgentHubSenderMuted } from './agent-hub-sender-mute'
import type { AgentHubInboxView } from './use-agent-hub-inbox-view'

export type AgentHubInboxRunning = {
  countOf: (bot: Bot) => number
  show: () => void
}

export function AgentHubInboxAnswered({ name }: { name: string }): React.JSX.Element {
  return (
    <div data-agent-hub-answered className="px-2 py-1.5 text-xs text-status-success">
      {translate('agentHub.inbox.answeredBy', 'Answered · {{name}}', { name })}
    </div>
  )
}

/** One sender's (bot's or project's) collapsible card. */
export function AgentHubInboxSenderCard({
  card,
  view,
  context,
  running
}: {
  card: Card
  view: AgentHubInboxView
  context: AgentHubInboxEntryContext
  running?: AgentHubInboxRunning
}): React.JSX.Element {
  const [group] = card.groups
  const sender = agentHubInboxSender(group!, context.actions.locationOf)
  const hostId = card.project?.hostId ?? sender.hostId
  const offline = useBotHostOffline(hostId)
  const host = useBotHostLabel(hostId) ?? card.project?.hostChip ?? sender.hostChip
  const muted = useAgentHubSenderMuted(agentHubInboxSenderMuteKey(sender))
  const results = view.mode === 'results'
  const suggestions = view.mode === 'suggestions'
  // Why: a suggestions card is newest first, so its head speaks for the row listed first.
  const lead = suggestions ? card.rows[0]! : card.oldest
  const countShown = results ? card.rows.length - card.failed : card.rows.length
  const open = view.openCards.has(card.key)
  const selected = view.selectedCardKey === card.key
  const name = card.project?.label ?? sender.name
  const paneKeys = card.rows.flatMap(({ entry: { payload } }) =>
    payload.type === 'finished' ? [payload.thread.paneKey] : []
  )
  const menu =
    card.groups.length === 1
      ? agentHubInboxSenderMenu(group!, sender, context, muted)
      : paneKeys.length > 0
        ? [
            {
              id: 'mark-read',
              label: translate('agentHub.inbox.menu.markAllRead', 'Mark all read'),
              onSelect: () => context.onMarkRead(paneKeys)
            }
          ]
        : []
  const answered =
    view.mode === 'needs-you'
      ? view.ghosts.filter((ghost) => card.groups.some(({ key }) => key === ghost.groupKey))
      : []
  const runningCount = sender.bot ? (running?.countOf(sender.bot) ?? 0) : 0

  return (
    <div
      data-agent-hub-inbox-card={card.key}
      data-bot={sender.bot ? botRefKey(sender.bot) : undefined}
      className="mb-1.5"
    >
      <AgentHubInboxContextMenu items={menu} linkWorktreeId={sender.bot?.folderWorkspaceId ?? null}>
        <div
          data-agent-hub-inbox-head
          data-selected={selected}
          className="group/head flex min-w-0 items-center gap-1 rounded-lg bg-foreground/[0.03] pr-1.5 hover:bg-foreground/[0.05] data-[selected=true]:bg-foreground/[0.07]"
        >
          <button
            type="button"
            aria-expanded={open}
            onClick={() => view.toggleCard(card.key)}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold text-foreground/85 select-none"
          >
            <HubFoldChevron open={open} className="size-3.5 text-muted-foreground/70" />
            {sender.bot && !card.project ? (
              <BotAvatar bot={sender.bot} className="size-5 rounded-full text-[10px]" />
            ) : (
              <Folder aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            )}
            <span className="min-w-0 truncate">{name}</span>
            {sender.handle && !card.project ? (
              <span className="shrink-0 font-normal text-muted-foreground">{sender.handle}</span>
            ) : null}
            {host ? (
              <span className="shrink-0 font-normal text-muted-foreground">{host}</span>
            ) : null}
            {offline ? (
              <span className="shrink-0 font-normal text-muted-foreground">
                {translate('agentHub.inbox.offline', 'offline')}
              </span>
            ) : null}
            <span className="min-w-0 flex-1 truncate font-normal text-muted-foreground">
              {open ? null : agentHubInboxEntryGist(lead.entry)}
            </span>
            {countShown > 0 ? (
              <span
                className={cn(
                  'shrink-0 font-mono text-[11px]',
                  results && 'text-status-success',
                  suggestions && 'text-foreground/80',
                  !results && !suggestions && 'text-agent-question-text'
                )}
              >
                {countShown}
              </span>
            ) : null}
            {card.failed > 0 ? (
              <span className="shrink-0 font-mono text-[11px] text-destructive">
                {translate('agentHub.inbox.failedCount', '{{value0}} failed', {
                  value0: card.failed
                })}
              </span>
            ) : null}
            <AgentHubInboxTime since={lead.entry.since} now={context.now} />
          </button>
          {results && paneKeys.length > 0 ? (
            <button
              type="button"
              tabIndex={-1}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => context.onMarkRead(paneKeys)}
              className="h-6 shrink-0 rounded-md px-1.5 text-xs whitespace-nowrap text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
            >
              {translate('agentHub.inbox.markRead', 'Mark read')}
            </button>
          ) : null}
          {menu.length > 0 && card.groups.length === 1 ? (
            <span className="hidden group-hover/head:flex group-focus-within/head:flex has-[[data-state=open]]:flex">
              <AgentHubInboxMoreMenu
                items={menu}
                label={translate('agentHub.inbox.senderMenu', '{{name}} menu', { name })}
              >
                <MoreHorizontal className="size-3.5" />
              </AgentHubInboxMoreMenu>
            </span>
          ) : null}
        </div>
      </AgentHubInboxContextMenu>
      <HubCollapse open={open}>
        {card.sections.map((section) => (
          <div key={section.key}>
            {section.place ? (
              <div className="flex min-w-0 items-center gap-1.5 pt-1.5 pr-2 pb-0.5 pl-7 text-xs text-muted-foreground/70">
                <AgentHubBotOriginGlyph origin={section.place.origin} className="size-3 shrink-0" />
                <span className="truncate">
                  {section.place.title ?? originLabel(section.place.origin)}
                </span>
              </div>
            ) : null}
            {section.rows.map((row) =>
              row.entry.kind === 'suggestion' ? (
                <AgentHubInboxSuggestionRow
                  key={row.entry.id}
                  row={row}
                  view={view}
                  context={context}
                />
              ) : (
                <AgentHubInboxItemRow
                  key={row.entry.id}
                  row={row}
                  projectRow={card.project !== null}
                  view={view}
                  context={context}
                />
              )
            )}
          </div>
        ))}
        {answered.map((item) => (
          <AgentHubInboxAnswered key={item.id} name={item.name} />
        ))}
        {running && runningCount > 0 && !suggestions ? (
          <button
            type="button"
            tabIndex={-1}
            onClick={running.show}
            className="ml-7 rounded-md py-1 text-left text-xs text-muted-foreground hover:text-foreground hover:underline"
          >
            {translate('agentHub.inbox.runningLink', '{{value0}} running · Show in Running', {
              value0: runningCount
            })}
          </button>
        ) : null}
      </HubCollapse>
    </div>
  )
}
