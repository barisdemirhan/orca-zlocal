import { Folder, PictureInPicture2 } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { useBots } from '@/lib/bot-catalog'
import { formatShortTimeAgo } from '../../../../shared/time-format/short-time-ago'
import { activityThreadRowCopy } from '../activity/threads/activity-thread-presentation'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import type { AgentHubThreadActions } from './AgentHubPanelSections'
import { AgentHubRunningBotCard } from './AgentHubRunningBotCard'
import { AgentHubBotWorkReporter } from './AgentHubRunningBotRuns'
import { AgentHubRunningCard } from './AgentHubRunningCard'
import { AgentHubRunningNodes } from './AgentHubRunningNodes'
import { HubSection } from './AgentHubSectionHeader'
import type { AgentHubLineage } from './agent-hub-lineage'
import { agentHubTurnSince } from './agent-hub-lists'
import { useAgentHubPanelListState } from './agent-hub-panel-list-state'
import { toggleAgentHubRunningFold } from './agent-hub-running-fold'
import type { AgentHubRunningModel, AgentHubRunningProjectCard } from './agent-hub-running-model'
import { useAgentHubRunningModel } from './use-agent-hub-running-model'
import { useAgentHubWorktreeBot } from './use-agent-hub-worktree-bot'

function projectSummary(card: AgentHubRunningProjectCard, now: number): string {
  return [
    translate('agentHub.running.runningCount', '{{count}} running', { count: card.running }),
    card.subagents > 0
      ? translate('agentHub.running.extraSubagents', '+{{count}} subagents', {
          count: card.subagents,
          defaultValue_one: '+{{count}} subagent'
        })
      : null,
    translate('agentHub.running.longest', 'longest {{value0}}', {
      value0: formatShortTimeAgo(card.since, now)
    })
  ]
    .filter(Boolean)
    .join(' · ')
}

export function AgentHubRunningView({
  model,
  closed,
  selectedKey,
  now,
  actions,
  onPopoutAll
}: {
  model: AgentHubRunningModel
  /** Folded cards and parent rows. */
  closed: ReadonlySet<string>
  selectedKey: string | null
  now: number
  actions: AgentHubThreadActions
  /** Opens every listed agent's mirror at once. */
  onPopoutAll: () => void
}): React.JSX.Element {
  const { projects, bots } = model
  if (projects.length === 0 && bots.length === 0) {
    return (
      <div className="flex flex-col items-center px-2.5 pt-5.5 pb-4.5 text-center">
        <b className="text-[13px] font-medium text-foreground/85">
          {translate('agentHub.running.empty', 'No agent is working right now')}
        </b>
      </div>
    )
  }
  const tools = (
    <>
      <button
        type="button"
        tabIndex={-1}
        onClick={onPopoutAll}
        className="mr-2 flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <PictureInPicture2 aria-hidden className="size-3" />
        {translate('agentHub.running.popOutAll', 'Pop out all')}
      </button>
      <span className="text-[11px] font-medium text-muted-foreground/70">
        {translate('agentHub.running.longestFirst', 'longest first')}
      </span>
    </>
  )
  return (
    <>
      {projects.length > 0 ? (
        <HubSection label={translate('agentHub.running.projects', 'Projects')} action={tools} />
      ) : null}
      {projects.map((card) => {
        const open = !closed.has(card.key)
        const first = card.nodes[0].thread
        return (
          <AgentHubRunningCard
            key={card.key}
            open={open}
            selected={selectedKey === card.key}
            onToggle={() => toggleAgentHubRunningFold(card.key, open)}
            heading={
              <>
                <Folder aria-hidden className="size-3.5 shrink-0 text-muted-foreground/70" />
                <span className="min-w-0 truncate">{actions.locationOf(first).project}</span>
              </>
            }
            summary={projectSummary(card, now)}
            preview={
              card.longest && 'thread' in card.longest
                ? `${activityThreadRowCopy(card.longest.thread).taskTitle} · ${formatShortTimeAgo(agentHubTurnSince(card.longest.thread), now)}`
                : null
            }
          >
            <AgentHubRunningNodes
              nodes={card.nodes}
              inBot={false}
              closed={closed}
              now={now}
              actions={actions}
            />
          </AgentHubRunningCard>
        )
      })}
      {bots.length > 0 ? (
        <>
          <HubSection
            label={translate('agentHub.running.bots', 'Bots')}
            action={projects.length === 0 ? tools : undefined}
          />
          {bots.map((card) => (
            <AgentHubRunningBotCard
              key={card.key}
              card={card}
              closed={closed}
              selected={selectedKey === card.key}
              now={now}
              actions={actions}
            />
          ))}
        </>
      ) : null}
    </>
  )
}

export function AgentHubRunningBody({
  working,
  lineage,
  ...props
}: Omit<Parameters<typeof AgentHubRunningView>[0], 'model' | 'closed'> & {
  working: readonly AgentPaneThread[]
  lineage: AgentHubLineage
}): React.JSX.Element {
  const botsOn = useAgentHubWorktreeBot() !== undefined
  const bots = useBots(botsOn)
  const model = useAgentHubRunningModel(working, lineage)
  const { runningClosed } = useAgentHubPanelListState()
  return (
    <>
      {bots.map((bot) => (
        <AgentHubBotWorkReporter key={`${bot.hostId}:${bot.id}`} bot={bot} />
      ))}
      <AgentHubRunningView {...props} model={model} closed={runningClosed} />
    </>
  )
}
