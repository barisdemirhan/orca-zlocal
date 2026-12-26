import { Loader2 } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { formatShortTimeAgo } from '../../../../shared/time-format/short-time-ago'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import { activityThreadRowCopy } from '../activity/threads/activity-thread-presentation'
import { BotAvatar } from '../bots/avatars/BotAvatar'
import { useBotHostLabel } from '../bots/use-bot-host-label'
import { HubChip } from './AgentHubInlineLabels'
import type { AgentHubThreadActions } from './AgentHubPanelSections'
import { AgentHubRunningCard } from './AgentHubRunningCard'
import { AgentHubRunningNodes } from './AgentHubRunningNodes'
import { mirrorBotChat } from './agent-hub-bot-mirror'
import { agentHubTurnSince } from './agent-hub-lists'
import { toggleAgentHubRunningFold } from './agent-hub-running-fold'
import type { AgentHubRunningBotCard as BotCard } from './agent-hub-running-model'

function summaryOf(card: BotCard): string {
  return [
    card.chats > 0
      ? translate('agentHub.running.chats', '{{count}} chats', {
          count: card.chats,
          defaultValue_one: '{{count}} chat'
        })
      : null,
    card.workers > 0
      ? translate('agentHub.row.workers', '{{count}} workers', {
          count: card.workers,
          defaultValue_one: '{{count}} worker'
        })
      : null,
    card.subagents > 0
      ? translate('agentHub.running.subagents', '{{count}} subagents', {
          count: card.subagents,
          defaultValue_one: '{{count}} subagent'
        })
      : null,
    card.runs.length > 0
      ? translate('agentHub.running.automations', '{{count}} automations', {
          count: card.runs.length,
          defaultValue_one: '{{count}} automation'
        })
      : null
  ]
    .filter(Boolean)
    .join(' · ')
}

function previewOf(card: BotCard, now: number): string | null {
  const { longest } = card
  if (!longest) {
    return null
  }
  return 'run' in longest
    ? `${longest.run.title} · ${formatShortTimeAgo(longest.run.at, now)}`
    : `${activityThreadRowCopy(longest.thread).taskTitle} · ${formatShortTimeAgo(agentHubTurnSince(longest.thread), now)}`
}

/** A bot's card: its chats with the workers each started, and its automation runs. */
export function AgentHubRunningBotCard({
  card,
  closed,
  selected,
  now,
  actions
}: {
  card: BotCard
  closed: ReadonlySet<string>
  selected: boolean
  now: number
  actions: AgentHubThreadActions
}): React.JSX.Element {
  const { bot } = card
  const hostLabel = useBotHostLabel(bot.hostId)
  const open = !closed.has(card.key)
  return (
    <AgentHubRunningCard
      open={open}
      selected={selected}
      onToggle={() => toggleAgentHubRunningFold(card.key, open)}
      heading={
        <>
          <BotAvatar bot={bot} className="size-5 shrink-0 rounded-md text-[10px]" />
          <span className="min-w-0 truncate">{bot.name}</span>
          {bot.hostId !== LOCAL_EXECUTION_HOST_ID && hostLabel ? (
            <HubChip>{hostLabel}</HubChip>
          ) : null}
        </>
      }
      summary={`${summaryOf(card)} · ${card.running}`}
      preview={previewOf(card, now)}
    >
      <AgentHubRunningNodes nodes={card.nodes} inBot closed={closed} now={now} actions={actions} />
      {card.runs.map((run) => (
        <div
          key={run.key}
          onClick={run.sessionId ? () => void mirrorBotChat(run.bot, run.sessionId) : undefined}
          className="flex cursor-pointer items-center gap-2 rounded-lg py-1 pr-2 pl-2 text-[13px] hover:bg-accent"
        >
          <span className="grid w-3 shrink-0 place-items-center">
            <Loader2 aria-hidden className="size-3 animate-spin text-muted-foreground" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{run.title}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {translate('agentHub.running.automationRunLine', 'Automation run')}
            </span>
          </span>
          <span className="shrink-0 font-mono text-[11px] text-muted-foreground/70">
            {formatShortTimeAgo(run.at, now)}
          </span>
        </div>
      ))}
    </AgentHubRunningCard>
  )
}
