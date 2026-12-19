import type { BotChatTreeChat } from '../../../../shared/bots/bot-chat-tree'
import type { AgentPaneThread } from '../activity/threads/activity-thread-types'
import { findAgentHubBotWorker } from './agent-hub-bot-chat-claims'
import type { AgentHubInboxItem } from './agent-hub-inbox-model'
import type { AgentHubInboxChatPlace } from './agent-hub-inbox-sender-cards'

export type AgentHubInboxBotTree = {
  hostId: string
  chats: readonly BotChatTreeChat[]
  workspaceChats: Readonly<Record<string, string>>
}

type Pane = { paneKey: string; worktreeId: string | null; hostId: string }

function paneOf(entry: AgentHubInboxItem): Pane | null {
  const { payload } = entry
  if (payload.type === 'thread' || payload.type === 'finished') {
    const { paneKey, worktree } = payload.thread
    return { paneKey, worktreeId: worktree.id, hostId: worktree.hostId ?? 'local' }
  }
  if (payload.type === 'request') {
    return { paneKey: payload.item.request.caller.paneKey, worktreeId: null, hostId: 'local' }
  }
  return null
}

function placeOfChat(chat: BotChatTreeChat, workerName: string | null): AgentHubInboxChatPlace {
  return {
    key: `chat:${chat.chatId}`,
    origin: chat.origin,
    title: chat.origin === 'home' && !chat.homeOf ? null : chat.title,
    workerName
  }
}

function placeByOrigin(origin: string | undefined): AgentHubInboxChatPlace | null {
  switch (origin) {
    case 'home':
    case 'slack':
    case 'linear':
    case 'github':
    case 'automation':
    case 'side':
    case 'worker':
      return { key: `origin:${origin}`, origin, title: null, workerName: null }
    default:
      return null
  }
}

/** The bot chat an entry belongs under; `sessionOf` names the chat session a pane shows. */
export function agentHubInboxChatPlace(
  entry: AgentHubInboxItem,
  tree: AgentHubInboxBotTree | undefined,
  sessionOf: (thread: AgentPaneThread) => string | null
): AgentHubInboxChatPlace | null {
  const { payload } = entry
  if (payload.type === 'bot-item') {
    const chat = tree?.chats.find((candidate) => candidate.chatId === payload.item.chat.id)
    if (chat) {
      return placeOfChat(chat, null)
    }
    const place = placeByOrigin(entry.origin)
    return place
      ? { ...place, key: `chat:${payload.item.chat.id}`, title: payload.item.chat.title ?? null }
      : null
  }
  const pane = paneOf(entry)
  if (tree && pane) {
    const isWorker = entry.origin === 'worker'
    const started = findAgentHubBotWorker(tree.chats, pane, tree.hostId)
    if (started) {
      return placeOfChat(started.chat, started.worker.title)
    }
    const session =
      payload.type === 'thread' || payload.type === 'finished' ? sessionOf(payload.thread) : null
    const chatId = isWorker && pane.worktreeId ? tree.workspaceChats[pane.worktreeId] : null
    const chat = tree.chats.find(
      (candidate) =>
        candidate.chatId === chatId ||
        (session !== null &&
          (candidate.chatId === session || candidate.liveSessionId === session)) ||
        (entry.origin === 'home' && candidate.origin === 'home' && !candidate.homeOf)
    )
    if (chat) {
      return placeOfChat(chat, null)
    }
  }
  return placeByOrigin(entry.origin)
}
