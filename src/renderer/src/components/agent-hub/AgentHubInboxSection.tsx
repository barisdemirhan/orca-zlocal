import { useEffect } from 'react'
import type { Bot } from '../../../../shared/bot-types'
import { useBotChatTree } from '../bots/use-bot-chat-tree'
import { AgentHubInboxSenderCard, type AgentHubInboxRunning } from './AgentHubInboxSenderCard'
import { AgentHubInboxSenderRow } from './AgentHubInboxSenderRow'
import type { AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import type { AgentHubInboxView } from './use-agent-hub-inbox-view'

/** One hook call per bot: reads its chat tree for the card's per-chat sub-headers. */
function BotTreeReporter({
  bot,
  groupKey,
  report
}: {
  bot: Bot
  groupKey: string
  report: AgentHubInboxView['reportBotTree']
}): null {
  const { chats, workspaceChats } = useBotChatTree(bot)
  useEffect(
    () => report(groupKey, { hostId: bot.hostId, chats, workspaceChats }),
    [bot.hostId, chats, groupKey, report, workspaceChats]
  )
  return null
}

export function AgentHubInboxSection({
  view,
  context,
  running
}: {
  view: AgentHubInboxView
  context: AgentHubInboxEntryContext
  running?: AgentHubInboxRunning
}): React.JSX.Element {
  if (view.mode === 'suggestions') {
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
          />
        ))}
      </section>
    )
  }
  return (
    <section data-agent-hub-box={view.side} className="mb-2">
      {view.cards.map((card) => {
        const bot =
          card.side === 'bots' ? card.rows.find(({ entry }) => entry.bot)?.entry.bot : null
        return (
          <div key={card.key}>
            {bot ? (
              <BotTreeReporter
                bot={bot}
                groupKey={card.groups[0]!.key}
                report={view.reportBotTree}
              />
            ) : null}
            <AgentHubInboxSenderCard card={card} view={view} context={context} running={running} />
          </div>
        )
      })}
    </section>
  )
}
