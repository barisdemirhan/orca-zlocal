import type { BotChatTreeChat, BotChatTreeWorker } from '../../../../shared/bots/bot-chat-tree'

/** The pane a thread runs in, as a bot's chat tree names workers. */
export type AgentHubWorkerPane = { paneKey: string; worktreeId: string; hostId: string }

/** The bot chat that started this pane's work and its worker: by pane, else by workspace for a worker with no pane. */
export function findAgentHubBotWorker(
  chats: readonly BotChatTreeChat[],
  pane: Omit<AgentHubWorkerPane, 'worktreeId'> & { worktreeId: string | null },
  botHostId: string
): { chat: BotChatTreeChat; worker: BotChatTreeWorker } | null {
  const tests: ((worker: BotChatTreeWorker) => boolean)[] = [
    (worker) => worker.paneKey === pane.paneKey,
    (worker) =>
      // Why only paneless workers: a workspace can hold other agents beside a known worker pane.
      !worker.paneKey &&
      worker.worktreeId === pane.worktreeId &&
      (worker.hostId ?? botHostId) === pane.hostId
  ]
  for (const matches of tests) {
    for (const chat of chats) {
      const worker = chat.running.find(matches) ?? chat.finished.find(matches)
      if (worker) {
        return { chat, worker }
      }
    }
  }
  return null
}

export function findAgentHubBotWorkerChat(
  chats: readonly BotChatTreeChat[],
  pane: AgentHubWorkerPane,
  botHostId: string
): BotChatTreeChat | null {
  return findAgentHubBotWorker(chats, pane, botHostId)?.chat ?? null
}

/** Whether `session` is this chat's; a continued chat runs under a newer session than its id. */
export function isAgentHubBotChatSession(
  chat: BotChatTreeChat,
  session: string | null | undefined
): boolean {
  return Boolean(session) && (chat.chatId === session || chat.liveSessionId === session)
}
