import { useEffect } from 'react'
import { useBotActivity } from '../bots/use-bot-activity'
import { useBotChatTree } from '../bots/use-bot-chat-tree'
import type { Bot } from '../../../../shared/bot-types'
import { publishAgentHubRunningBotWork } from './agent-hub-running-bot-work-store'

/** Reads one bot's chats and automation runs in progress for the Running tab; renders nothing. */
export function AgentHubBotWorkReporter({ bot }: { bot: Bot }): null {
  const inProgress = useBotActivity(bot).inProgress
  const { chats, workspaceChats } = useBotChatTree(bot)
  useEffect(() => {
    publishAgentHubRunningBotWork(`${bot.hostId}:${bot.id}`, {
      bot,
      chats,
      workspaceChats,
      runs: inProgress.flatMap((row) =>
        row.kind === 'run'
          ? [{ key: row.key, bot, title: row.automationName, at: row.at, sessionId: row.sessionId }]
          : []
      )
    })
  }, [bot, inProgress, chats, workspaceChats])
  return null
}
