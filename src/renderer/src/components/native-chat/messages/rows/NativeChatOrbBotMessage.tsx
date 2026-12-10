import { useContext } from 'react'
import { AgentHubOrbComposerContext } from '../../../agent-hub/agent-hub-orb-composer'
import { AgentHubOrbBotMessage } from '../../../agent-hub/AgentHubOrbBotMessage'
import { useAgentMessageSenderBot } from '../agent-senders/native-chat-agent-message-sender-label'
import type { NativeChatMessage } from '../../../../../../shared/native-chat/native-chat-types'

type SenderBotArgs = Parameters<typeof useAgentMessageSenderBot>

/** In the Orb, mail from a bot reads as that bot's own message; null elsewhere. */
export function useNativeChatOrbBotMessage({
  sender,
  worktreeId,
  target,
  dispatchId,
  message,
  label,
  subject,
  text
}: {
  sender: SenderBotArgs[0]
  worktreeId: SenderBotArgs[1]
  target: SenderBotArgs[2]
  dispatchId: SenderBotArgs[3]
  message: NativeChatMessage
  label: string
  subject: string | null
  text: string
}): React.JSX.Element | null {
  const inOrb = useContext(AgentHubOrbComposerContext) !== null
  const senderBot = useAgentMessageSenderBot(sender, worktreeId, target, dispatchId)
  if (!inOrb || !(senderBot || (sender?.bot && sender.host))) {
    return null
  }
  return (
    <AgentHubOrbBotMessage
      messageId={message.id}
      name={label}
      bot={senderBot}
      carried={senderBot ? null : { avatar: sender?.botAvatar ?? null }}
      subject={subject}
      host={sender?.host ?? null}
      timestamp={message.timestamp}
      text={text}
    />
  )
}
