import type { Ref } from 'react'
import {
  Check,
  ChevronLeft,
  GitBranch,
  MessageSquare,
  PictureInPicture2,
  SquareTerminal
} from 'lucide-react'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { Button } from '@/components/ui/button'
import { translate } from '@/i18n/i18n'
import { formatAgentTypeLabel } from '../../../../shared/agent-status/presentation/agent-type-label'
import { agentTypeToIconAgent } from '../../../../shared/agent-status/presentation/agent-type-icon-agent'
import { formatShortTimeAgo } from '../../../../shared/time-format/short-time-ago'
import { BotAvatar } from '../bots/avatars/BotAvatar'
import type { AgentHubCardControl } from './AgentHubAttentionCard'
import { AgentHubInboxEntryView, type AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import { HubChip, HubKeys } from './AgentHubInlineLabels'
import { AgentHubListPaneWorkers, AgentHubListPaneSleeping } from './AgentHubListPaneParts'
import { agentHubInboxEntryGist } from './agent-hub-inbox-sender'
import { mirrorBotChat } from './agent-hub-bot-mirror'
import { agentHubMessageSummary } from './agent-hub-message-summary'
import { agentHubStateWord } from './agent-hub-copy'
import type { AgentHubListRow } from './agent-hub-list-model'
import type { AgentHubLocation } from './agent-hub-pane-target'

export type AgentHubListPaneProps = {
  /** null: nothing selected -> calm empty state ("Nobody needs you" when `calm`, else "Pick a row"). */
  row: AgentHubListRow | null
  calm: boolean
  now: number
  location: AgentHubLocation | null
  /** Built by the panel exactly like AgentHubPanel builds its inbox context; pass it to AgentHubInboxEntryView. */
  context: AgentHubInboxEntryContext
  onJump: (row: AgentHubListRow) => void
  onMirror: (row: AgentHubListRow) => void
  onSelectKey: (key: string) => void
  /** Narrow window: shows a "‹ List" back button at the top. */
  onBack?: () => void
  /** Lets the list answer the card with 1–9 while it keeps the keyboard. */
  controlRef?: Ref<AgentHubCardControl>
}

function rowTitle(row: AgentHubListRow): string {
  if (row.terminal) {
    return row.terminal.title
  }
  return row.entry ? agentHubInboxEntryGist(row.entry) : ''
}

function stateLabel(row: AgentHubListRow): { text: string; tone: 'neutral' | 'ask' } {
  switch (row.section) {
    case 'ask':
      return { text: translate('agentHub.list.stateAsk', 'Needs you'), tone: 'ask' }
    case 'work':
      return { text: translate('agentHub.list.stateWork', 'Working'), tone: 'neutral' }
    case 'sleep':
      return { text: translate('agentHub.list.stateSleep', 'Sleeping'), tone: 'neutral' }
    default:
      return {
        text: row.unread
          ? translate('agentHub.list.stateUnread', 'Done · unread')
          : agentHubStateWord(row.thread),
        tone: 'neutral'
      }
  }
}

function PaneAvatar({ row }: { row: AgentHubListRow }): React.JSX.Element {
  if (row.bot) {
    return <BotAvatar bot={row.bot} className="size-8 shrink-0 rounded-lg text-xs" />
  }
  const agent = agentTypeToIconAgent(row.thread?.agentType ?? row.terminal?.idleAgent ?? null)
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-foreground/[0.07] text-muted-foreground">
      {agent ? <AgentIcon agent={agent} size={18} /> : <SquareTerminal className="size-4" />}
    </span>
  )
}

function PaneHeader({
  row,
  now,
  location
}: {
  row: AgentHubListRow
  now: number
  location: AgentHubLocation | null
}): React.JSX.Element {
  const state = stateLabel(row)
  const workspace = location?.workspace ?? row.workspace
  const typeLabel = row.shell
    ? translate('agentHub.list.shell', 'Shell')
    : row.bot
      ? row.bot.name
      : formatAgentTypeLabel(row.thread?.agentType ?? row.terminal?.idleAgent ?? null)
  return (
    <div className="flex items-start gap-3">
      <PaneAvatar row={row} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="text-sm leading-5 font-semibold break-words text-foreground">
          {rowTitle(row)}
        </h3>
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
          <span>{typeLabel}</span>
          {workspace ? (
            <>
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1 break-all">
                <GitBranch className="size-3 shrink-0" />
                {workspace}
              </span>
            </>
          ) : null}
          {location?.host ? <HubChip>{location.host}</HubChip> : null}
          {row.since ? (
            <>
              <span aria-hidden>·</span>
              <span>{formatShortTimeAgo(row.since, now)}</span>
            </>
          ) : null}
          <HubChip tone={state.tone}>{state.text}</HubChip>
        </div>
      </div>
    </div>
  )
}

function PaneActions({
  row,
  context,
  onJump,
  onMirror
}: Pick<AgentHubListPaneProps, 'context' | 'onJump' | 'onMirror'> & {
  row: AgentHubListRow
}): React.JSX.Element {
  const { entry, bot } = row
  const sessionId = entry?.payload.type === 'bot-item' ? entry.payload.item.chat.id : null
  const chat =
    bot && sessionId ? (
      <Button size="xs" variant="default" onClick={() => void mirrorBotChat(bot, sessionId)}>
        <MessageSquare />
        {translate('agentHub.list.openChat', 'Open chat')}
        <HubKeys keys={['C']} />
      </Button>
    ) : null
  if (!row.terminal) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {chat ?? (
          <Button
            size="xs"
            variant="default"
            onClick={() => entry && context.onOpenEntry(entry, false)}
          >
            {translate('agentHub.list.open', 'Open')}
          </Button>
        )}
      </div>
    )
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {chat}
      <Button size="xs" variant={chat ? 'outline' : 'default'} onClick={() => onJump(row)}>
        <GitBranch />
        {row.shell
          ? translate('agentHub.list.goToTerminal', 'Go to terminal')
          : translate('agentHub.list.goToWorktree', 'Go to worktree')}
        <HubKeys keys={['G']} />
      </Button>
      <Button size="xs" variant="outline" onClick={() => onMirror(row)}>
        <PictureInPicture2 />
        {translate('agentHub.list.mirror', 'Mirror')}
        <HubKeys keys={['M']} />
      </Button>
    </div>
  )
}

export function AgentHubListPane({
  row,
  calm,
  now,
  location,
  context,
  onJump,
  onMirror,
  onSelectKey,
  onBack,
  controlRef
}: AgentHubListPaneProps): React.JSX.Element {
  if (!row) {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center gap-1 p-6 text-center text-xs text-muted-foreground">
        {calm ? (
          <>
            <Check className="mb-1 size-5 text-muted-foreground" />
            <b className="text-sm font-semibold text-foreground">
              {translate('agentHub.list.calmTitle', 'Nobody needs you')}
            </b>
            <span>{translate('agentHub.list.calmBody', 'Agents that ask will show up here.')}</span>
          </>
        ) : (
          <span>{translate('agentHub.list.pickRow', 'Pick a row')}</span>
        )}
      </div>
    )
  }
  const entry = row.thread?.paneEntry ?? row.thread?.latestEvent?.entry
  const lastMessage = entry?.lastAssistantMessageIsToolOutput
    ? undefined
    : entry?.lastAssistantMessage?.trim()
  const children = row.terminal?.children ?? []
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 scrollbar-sleek">
      {onBack ? (
        <Button size="xs" variant="ghost" className="-ml-1 self-start" onClick={onBack}>
          <ChevronLeft />
          {translate('agentHub.list.back', 'List')}
        </Button>
      ) : null}
      <PaneHeader row={row} now={now} location={location} />
      <PaneActions row={row} context={context} onJump={onJump} onMirror={onMirror} />
      {row.entry ? (
        <AgentHubInboxEntryView entry={row.entry} context={context} controlRef={controlRef} />
      ) : null}
      {lastMessage ? (
        <section className="flex flex-col gap-1">
          <h4 className="text-xs font-semibold text-foreground">
            {translate('agentHub.list.lastUpdate', 'Last update')}
          </h4>
          <p className="text-xs leading-5 break-words text-muted-foreground">
            {agentHubMessageSummary(lastMessage, 400)}
          </p>
        </section>
      ) : null}
      {children.length > 0 ? (
        <AgentHubListPaneWorkers workers={children} now={now} onSelectKey={onSelectKey} />
      ) : null}
      {row.section === 'sleep' && row.terminal ? (
        <AgentHubListPaneSleeping row={row.terminal} />
      ) : null}
    </div>
  )
}
