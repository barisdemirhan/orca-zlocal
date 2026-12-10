import { useAgentHubBotAskSteps } from './use-agent-hub-bot-ask-steps'
import { AgentHubBotAskView, type AgentHubBotAskVariant } from './AgentHubBotAskView'
import type { Bot } from '../../../../shared/bot-types'
import type { BotItem } from '../../../../shared/bots/bot-items'

/** A bot item's waiting ask, answered in place: the pop-outs, Inbox, bubble, chat cards and Orb all
 *  mount this, and hold their answers in the same draft store as the Items panel. */
export function AgentHubBotAskBlock(props: AskBlockProps): React.JSX.Element | null {
  // Why keyed: the item's read keeps its events across a uid change, so a reused block would show
  // the previous item's ask under this one and send its answers here.
  return <AskBlock key={`${props.bot.id}\0${props.item.uid}`} {...props} />
}

type AskBlockProps = {
  bot: Bot
  item: BotItem
  variant?: AgentHubBotAskVariant
  actions?: React.ReactNode
  className?: string
}

function AskBlock({ bot, item, variant, actions, className }: AskBlockProps): React.JSX.Element {
  const ask = useAgentHubBotAskSteps(bot, item)
  return <AgentHubBotAskView ask={ask} variant={variant} actions={actions} className={className} />
}
