import {
  CircleCheck,
  CircleMinus,
  CornerDownLeft,
  MessageSquare,
  Moon,
  MoreHorizontal,
  PictureInPicture2,
  SquareTerminal
} from 'lucide-react'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { translate } from '@/i18n/i18n'
import { agentTypeToIconAgent } from '../../../../shared/agent-status/presentation/agent-type-icon-agent'
import { formatShortTimeAgo } from '../../../../shared/time-format/short-time-ago'
import { BotAvatar } from '../bots/avatars/BotAvatar'
import { HubRowAction, HubRowMirrorActions } from './AgentHubRowActions'
import { HubStateIndicator } from './AgentHubStateMarks'
import { HubChip } from './AgentHubInlineLabels'
import { AgentHubInboxContextMenu } from './AgentHubInboxMenu'
import { agentHubInboxLinkWorktreeId } from './agent-hub-inbox-link-peek'
import { AgentHubRowContextMenu } from './AgentHubRowContextMenu'
import type { AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import { agentHubInboxEntryGist } from './agent-hub-inbox-sender'
import { agentHubInboxAskMenu } from './agent-hub-inbox-menus'
import { closeAgentHubAgent } from './agent-hub-close-agent'
import { agentHubIndicatorKind } from './agent-hub-lists'
import { paneTargetFromTerminalRow } from './agent-hub-pane-target'
import { activityThreadRowCopy } from '../activity/threads/activity-thread-presentation'
import type { AgentHubListRow } from './agent-hub-list-model'

export function agentHubListRowLabels(row: AgentHubListRow): { name: string; title: string } {
  if (row.terminal) {
    const title = row.terminal.title
    const name = row.bot?.name ?? (row.project || title)
    return { name, title: title === name ? '' : title }
  }
  const gist = row.entry ? agentHubInboxEntryGist(row.entry) : ''
  const name =
    row.bot?.name ??
    (row.thread
      ? activityThreadRowCopy(row.thread).taskTitle
      : translate('agentHub.list.request', 'Request'))
  return { name, title: gist === name ? '' : gist }
}

function SectionMark({ row }: { row: AgentHubListRow }): React.JSX.Element {
  switch (row.section) {
    case 'ask':
      return <HubStateIndicator kind="ask" />
    case 'work':
      return (
        <svg aria-hidden viewBox="0 0 16 16" className="size-3 text-status-warning">
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 2a6 6 0 0 0 0 12z" fill="currentColor" />
        </svg>
      )
    case 'sleep':
      return <Moon className="size-3 text-muted-foreground/70" />
    case 'wait':
      return row.unread ? (
        <CircleCheck className="size-3 text-status-success" />
      ) : (
        <CircleMinus className="size-3 text-muted-foreground/60" />
      )
  }
}

/** One row of the list layout: mark, who, what, chips, time; the selected row swaps the time for actions. */
export function AgentHubListRowView({
  row,
  selected,
  isWorker,
  hostLabel,
  now,
  context,
  onSelect,
  onJump,
  onMirror
}: {
  row: AgentHubListRow
  selected: boolean
  isWorker: boolean
  /** The machine's name; set only when the list spans several hosts. */
  hostLabel: string | null
  now: number
  context: AgentHubInboxEntryContext
  onSelect: (row: AgentHubListRow) => void
  onJump: (row: AgentHubListRow) => void
  onMirror: (row: AgentHubListRow) => void
}): React.JSX.Element {
  const { name, title } = agentHubListRowLabels(row)
  const terminal = row.terminal
  const agent = agentTypeToIconAgent(row.thread?.agentType ?? terminal?.idleAgent ?? null)
  const workers = terminal?.children.length ?? 0
  const sleeping = row.section === 'sleep'
  const body = (
    <div
      role="option"
      aria-selected={selected}
      data-selected={selected}
      data-unread={row.unread || row.section === 'ask'}
      data-agent-hub-row
      onClick={() => onSelect(row)}
      onDoubleClick={() => onJump(row)}
      className="group/row flex min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] hover:bg-accent data-[selected=true]:bg-accent"
    >
      <span className="grid w-3 shrink-0 place-items-center">
        <SectionMark row={row} />
      </span>
      {row.bot ? (
        <BotAvatar bot={row.bot} className="size-5 shrink-0 rounded-md text-[10px]" />
      ) : (
        <span
          data-sleeping={sleeping}
          className="grid size-5 shrink-0 place-items-center rounded-md bg-foreground/[0.07] text-muted-foreground data-[sleeping=true]:opacity-45"
        >
          {agent ? <AgentIcon agent={agent} size={13} /> : <SquareTerminal className="size-3.5" />}
        </span>
      )}
      <span
        data-sleeping={sleeping}
        className="min-w-0 flex-1 truncate group-data-[unread=true]/row:font-semibold data-[sleeping=true]:opacity-60"
      >
        {isWorker ? (
          <span className="mr-1.5 text-[11px] font-normal text-muted-foreground">
            {translate('agentHub.list.worker', 'worker')}
          </span>
        ) : null}
        <span className="font-medium">{name}</span>
        {title ? <span className="text-muted-foreground"> · {title}</span> : null}
      </span>
      {workers > 0 ? (
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {translate('agentHub.row.workers', '{{count}} workers', {
            count: workers,
            defaultValue_one: '{{count}} worker'
          })}
        </span>
      ) : null}
      {hostLabel ? <HubChip>{hostLabel}</HubChip> : null}
      <span className="flex shrink-0 items-center font-mono text-[11px] text-muted-foreground/70">
        {row.since > 0 ? (
          <span className="group-hover/row:hidden group-data-[selected=true]/row:hidden">
            {formatShortTimeAgo(row.since, now)}
          </span>
        ) : null}
        <span className="hidden items-center gap-0.5 group-hover/row:flex group-data-[selected=true]/row:flex">
          {row.bot ? (
            <HubRowAction
              label={translate('agentHub.list.openChat', 'Open chat')}
              onClick={() => onJump(row)}
            >
              <MessageSquare className="size-3.5" />
            </HubRowAction>
          ) : (
            <HubRowAction
              label={translate('agentHub.row.jump', 'Jump to this terminal')}
              onClick={() => onJump(row)}
            >
              <CornerDownLeft className="size-3.5" />
            </HubRowAction>
          )}
          {terminal ? (
            <HubRowMirrorActions
              mirrorKey={terminal.paneKey ?? terminal.tab.id}
              target={paneTargetFromTerminalRow(terminal)}
              onPopout={() => onMirror(row)}
            />
          ) : (
            <HubRowAction
              label={translate('agentHub.row.popOut', 'Pop out')}
              onClick={() => onMirror(row)}
            >
              <PictureInPicture2 className="size-3.5" />
            </HubRowAction>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={translate('agentHub.list.more', 'More')}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
              event.stopPropagation()
              // Why: the same menu as a right click, opened where the button is.
              event.currentTarget.closest('[data-agent-hub-row]')?.dispatchEvent(
                new MouseEvent('contextmenu', {
                  bubbles: true,
                  clientX: event.clientX,
                  clientY: event.clientY
                })
              )
            }}
            className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-foreground/[0.07] hover:text-foreground"
          >
            <MoreHorizontal className="size-3.5" />
          </button>
        </span>
      </span>
    </div>
  )
  if (terminal) {
    const target = paneTargetFromTerminalRow(terminal)
    return (
      <AgentHubRowContextMenu
        target={target}
        mirrorKey={terminal.paneKey ?? terminal.tab.id}
        sleeping={sleeping}
        unread={row.unread}
        onJump={() => onJump(row)}
        onPopout={() => onMirror(row)}
        onMarkRead={row.thread ? () => context.onMarkRead([row.thread!.paneKey]) : undefined}
        onClose={() =>
          closeAgentHubAgent(target, row.thread ? agentHubIndicatorKind(row.thread) : 'idle')
        }
      >
        {body}
      </AgentHubRowContextMenu>
    )
  }
  const items = row.entry ? agentHubInboxAskMenu(row.entry, context, () => onSelect(row)) : []
  return (
    <AgentHubInboxContextMenu
      items={items}
      linkWorktreeId={row.entry ? agentHubInboxLinkWorktreeId(row.entry.payload) : null}
    >
      {body}
    </AgentHubInboxContextMenu>
  )
}
