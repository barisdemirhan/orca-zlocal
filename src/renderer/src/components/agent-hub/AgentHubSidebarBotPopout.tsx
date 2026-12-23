import { useAppStoreKey } from '@/store/use-app-store-keys'
import type { Bot } from '../../../../shared/bot-types'
import type { BotChatTreeChat } from '../../../../shared/bots/bot-chat-tree'
import { mirrorBotChat } from './agent-hub-bot-mirror'
import { AgentHubPopOutButton } from './AgentHubPopOutButton'

function useAgentHubEnabled(): boolean {
  return useAppStoreKey('settings', (settings) => settings?.experimentalAgentHub === true)
}

/** The row's end (`BotRowText`) already shows its menu slot on hover and focus. */
function RowEndPopOut({ onPopOut }: { onPopOut: () => void }): React.JSX.Element {
  return (
    <AgentHubPopOutButton revealClassName="flex" variant="ghost-on-accent" onPopOut={onPopOut} />
  )
}

/** The sidebar bot row's Pop out: its Home chat in a mirror. Null when it has none. */
export function useAgentHubBotRowPopout(bot: Bot, offline: boolean): React.JSX.Element | null {
  const enabled = useAgentHubEnabled()
  return enabled && !offline ? (
    <RowEndPopOut onPopOut={() => void mirrorBotChat(bot, null)} />
  ) : null
}

/** A sidebar bot chat row's Pop out, beside its ⋯; a terminal-only run has neither. */
export function useAgentHubBotChatPopout(
  bot: Bot,
  chat: BotChatTreeChat
): React.JSX.Element | null {
  const enabled = useAgentHubEnabled()
  if (!enabled || chat.run) {
    return null
  }
  // The hub's Bots tab mirrors the same session: a /clear moves a chat past its first id.
  const sessionId = chat.origin === 'home' ? null : (chat.liveSessionId ?? chat.chatId)
  return <RowEndPopOut onPopOut={() => void mirrorBotChat(bot, sessionId)} />
}
