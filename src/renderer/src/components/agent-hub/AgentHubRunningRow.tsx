import { CornerDownLeft, SquareTerminal } from 'lucide-react'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { agentTypeToIconAgent } from '../../../../shared/agent-status/presentation/agent-type-icon-agent'
import { formatShortTimeAgo } from '../../../../shared/time-format/short-time-ago'
import { branchDisplayName } from '../sidebar/workspace-card/identity/worktree-branch-display'
import { activityThreadRowCopy } from '../activity/threads/activity-thread-presentation'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import type { AgentHubThreadActions } from './AgentHubPanelSections'
import { AgentHubPaneSleepAction } from './AgentHubPaneSleepAction'
import { HubRowAction, HubRowMirrorActions } from './AgentHubRowActions'
import { HubStateIndicator } from './AgentHubStateMarks'
import { HubFoldChevron } from './AgentHubFold'
import { agentHubIndicatorKind, agentHubToolName } from './agent-hub-lists'
import { findAgentHubMirrorMembership } from './agent-hub-mirror-membership'
import { useAgentHubMirrors } from './agent-hub-mirror-store'
import { agentHubMessageSummary } from './agent-hub-message-summary'
import { paneTargetFromThread } from './agent-hub-pane-target'
import type { AgentHubRunningNode } from './agent-hub-running-model'
import { useAgentHubProgress } from './use-agent-hub-progress'

function childrenLabel(workers: number, subagents: number): string {
  return [
    workers > 0
      ? translate('agentHub.row.workers', '{{count}} workers', {
          count: workers,
          defaultValue_one: '{{count}} worker'
        })
      : null,
    subagents > 0
      ? translate('agentHub.running.subagents', '{{count}} subagents', {
          count: subagents,
          defaultValue_one: '{{count}} subagent'
        })
      : null
  ]
    .filter(Boolean)
    .join(' · ')
}

function waitingLabel(workers: number, subagents: number): string {
  return workers > 0
    ? translate('agentHub.running.waitingOnWorkers', 'waiting on {{count}} workers', {
        count: workers,
        defaultValue_one: 'waiting on {{count}} worker'
      })
    : translate('agentHub.running.waitingOnSubagents', 'waiting on {{count}} subagents', {
        count: subagents,
        defaultValue_one: 'waiting on {{count}} subagent'
      })
}

function activityText(thread: AgentPaneThread): string | null {
  const message = thread.currentAgentEntry?.lastAssistantMessage
  return agentHubToolName(thread) ?? (message ? agentHubMessageSummary(message, 120) : null)
}

/** One agent of the Running tab: what it is, where it runs and what it does, and its fold chip. */
export function AgentHubRunningRow({
  node,
  inBot,
  fold,
  now,
  actions
}: {
  node: AgentHubRunningNode
  /** Listed on a bot's card, whose own workspaces need no place named. */
  inBot: boolean
  fold: { open: boolean; onToggle: () => void } | null
  now: number
  actions: AgentHubThreadActions
}): React.JSX.Element {
  const { thread, running } = node
  const title = activityThreadRowCopy(thread).taskTitle
  const target = paneTargetFromThread(thread, title)
  const progress = useAgentHubProgress(target)
  const presence = findAgentHubMirrorMembership(useAgentHubMirrors(), target)?.presence
  const current = useAppStore(
    (s) => s.activeView === 'terminal' && s.activeWorktreeId === thread.worktree.id
  )
  const agent = agentTypeToIconAgent(thread.agentType)
  const location = actions.locationOf(thread)
  const branch = branchDisplayName(thread.worktree.branch ?? '')
  const place = node.outsideBot
    ? [location.project, branch || location.workspace]
    : inBot
      ? []
      : [location.workspace, branch === location.workspace ? null : branch]
  const doing = running
    ? (progress ??
      activityText(thread) ??
      (inBot ? translate('agentHub.running.replying', 'Replying…') : null))
    : waitingLabel(node.workers.length, node.subagents.length)
  const kind = running ? 'work' : agentHubIndicatorKind(thread) === 'ask' ? 'ask' : 'idle'
  const selected = actions.isSelected(thread)
  return (
    <div
      role="option"
      aria-selected={selected}
      data-selected={selected}
      data-current={current}
      data-agent-hub-row
      title={
        current
          ? translate('agentHub.row.currentWorkspace', 'In the workspace you have open')
          : undefined
      }
      onClick={() => actions.onOpen(thread)}
      className="jump-palette-item group/row relative flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-transparent py-1 pr-2 pl-2 text-[13px] transition-opacity hover:bg-accent data-[current=true]:opacity-55 data-[current=true]:hover:opacity-100 data-[current=true]:data-[selected=true]:opacity-100"
    >
      {presence ? (
        <span
          aria-hidden
          data-presence={presence}
          className="absolute inset-y-[7px] -left-[3px] w-[2.5px] rounded-full bg-[var(--terminal-pane-locate)] data-[presence=chip]:opacity-35"
        />
      ) : null}
      <span className="grid w-3 shrink-0 place-items-center">
        <HubStateIndicator kind={kind} />
      </span>
      <span className="grid size-5 shrink-0 place-items-center rounded-md bg-foreground/[0.07] text-muted-foreground">
        {agent ? <AgentIcon agent={agent} size={13} /> : <SquareTerminal className="size-3.5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-medium">{title}</span>
          {thread.worktree.linkedPR ? (
            <span className="shrink-0 text-xs text-muted-foreground">
              #{thread.worktree.linkedPR}
            </span>
          ) : null}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {[...place, doing].filter(Boolean).join(' · ')}
        </span>
      </span>
      {fold ? (
        <button
          type="button"
          tabIndex={-1}
          aria-expanded={fold.open}
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.stopPropagation()
            fold.onToggle()
          }}
          className="flex shrink-0 items-center gap-0.5 rounded px-1 text-[11px] text-muted-foreground hover:bg-foreground/[0.06]"
        >
          {childrenLabel(node.workers.length, node.subagents.length)}
          <HubFoldChevron open={fold.open} className="size-3" />
        </button>
      ) : null}
      <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] text-muted-foreground/70">
        <span className="group-hover/row:hidden group-data-[selected=true]/row:hidden">
          {formatShortTimeAgo(node.since, now)}
        </span>
        <span className="hidden items-center gap-0.5 group-hover/row:flex group-data-[selected=true]/row:flex">
          <HubRowMirrorActions
            mirrorKey={thread.paneKey}
            target={target}
            onPopout={() => actions.onPopout(thread)}
          />
          <AgentHubPaneSleepAction target={target} appearance="row" />
          <HubRowAction
            label={translate('agentHub.row.jump', 'Jump to this terminal')}
            onClick={() => actions.onJump(thread)}
          >
            <CornerDownLeft className="size-3.5" />
          </HubRowAction>
        </span>
      </span>
    </div>
  )
}
