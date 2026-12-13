import { useEffect } from 'react'
import type { Bot } from '../../../../shared/bot-types'
import { useBotChatTree } from '../bots/use-bot-chat-tree'
import { AgentHubInboxSenderCard, type AgentHubInboxRunning } from './AgentHubInboxSenderCard'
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
  return (
    <section data-agent-hub-box={view.side} className="mb-2">
      {view.cards.map((card) => {
        const bot =
          card.side === 'bots' && view.mode !== 'suggestions'
            ? card.rows.find(({ entry }) => entry.bot)?.entry.bot
            : null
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
