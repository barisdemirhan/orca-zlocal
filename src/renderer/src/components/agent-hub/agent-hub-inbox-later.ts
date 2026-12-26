import { hideBotAskCard } from '../native-chat/bot-items/native-chat-bot-ask-later'
import { agentHubThreadCardKey, dismissAgentHubCard } from './agent-hub-answered-cards'
import type { AgentHubInboxSide } from './agent-hub-inbox-groups'
import type { AgentHubInboxItem, AgentHubInboxModel } from './agent-hub-inbox-model'

/** Later and Hide card are one record: the card hides and nothing is answered. */
export function laterAgentHubInboxEntry(
  { payload, id }: AgentHubInboxItem,
  markRead?: (paneKeys: string[]) => void
): void {
  // A finished result has nothing to put off: closing it reads it, so the counts drop.
  if (payload.type === 'finished') {
    markRead?.([payload.thread.paneKey])
  } else if (payload.type === 'bot-item') {
    hideBotAskCard(payload.bot, payload.item.uid, payload.askId)
  } else if (payload.type === 'thread') {
    dismissAgentHubCard(agentHubThreadCardKey(payload.thread), 'inbox')
  } else if (payload.type === 'request') {
    dismissAgentHubCard(id, 'inbox')
  }
}

export function finishedAgentHubPaneKeys(
  inbox: AgentHubInboxModel,
  side: AgentHubInboxSide
): string[] {
  return (inbox.boxes.find((box) => box.side === side)?.groups ?? []).flatMap((group) =>
    [...group.fails, ...group.results].flatMap(({ payload }) =>
      payload.type === 'finished' ? [payload.thread.paneKey] : []
    )
  )
}
