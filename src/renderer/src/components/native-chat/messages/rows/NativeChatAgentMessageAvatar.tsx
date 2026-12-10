import { SquareTerminal } from 'lucide-react'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { BotAvatar, CarriedBotAvatar } from '@/components/bots/BotAvatar'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type { AgentMessageSource } from '../../../../../../shared/agent-session/journal/agent-session-message-source'
import { agentMessageSenderIsSelfNamed } from '../../../../../../shared/agent-session/view/messages/agent-message-presentation'
import type { useAgentMessageSenderView } from '../agent-senders/native-chat-agent-message-sender-view'
import { useAgentMessageSenderBot } from '../agent-senders/native-chat-agent-message-sender-label'

const BOT_TILE = 'size-3.5 rounded-sm border-0 text-3xs'

export function AgentMessageAvatar({
  dispatchId,
  sender,
  agentType,
  worktreeId,
  target
}: {
  dispatchId?: string
  sender: AgentMessageSource['senders'][number] | undefined
  agentType: ReturnType<typeof useAgentMessageSenderView>['agentType']
  worktreeId: string | null
  target?: RuntimeClientTarget
}): React.JSX.Element {
  const bot = useAgentMessageSenderBot(sender, worktreeId, target, dispatchId)
  return bot ? (
    <BotAvatar bot={bot} className={BOT_TILE} />
  ) : sender?.bot && sender.host ? (
    // A paired computer's agent, which this computer's catalog doesn't hold.
    <CarriedBotAvatar
      name={sender.name ?? ''}
      avatar={sender.botAvatar ?? null}
      className={BOT_TILE}
    />
  ) : !agentType && agentMessageSenderIsSelfNamed(sender) ? (
    <SquareTerminal className="size-3.5 text-muted-foreground" aria-hidden />
  ) : (
    <AgentTypeIcon agentType={agentType} size={14} />
  )
}
