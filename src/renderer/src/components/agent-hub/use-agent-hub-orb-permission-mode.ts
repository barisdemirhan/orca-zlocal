import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import {
  isAgentChatPermissionMode,
  newChatPermissionMode,
  type AgentChatPermissionMode
} from '../../../../shared/agent-launch/permissions/agent-chat-permission-mode'
import { useAgentHubOrbBot } from './use-agent-hub-orb-bot'
import { getStructuredAgentSessionStatusFeed } from '@/runtime/native-chat/status/structured-agent-session-status-feed'

const LOCAL_TARGET = { kind: 'local' } as const

/** The mode the Orb chat runs in: the host's live word first, else the Orb bot's own mode. */
export function useAgentHubOrbPermissionMode(sessionId: string): AgentChatPermissionMode | null {
  const feed = useMemo(() => getStructuredAgentSessionStatusFeed(LOCAL_TARGET), [])
  useEffect(() => feed.activate(), [feed])
  const subscribe = useCallback(
    (listener: () => void) => feed.subscribeSession(sessionId, listener),
    [feed, sessionId]
  )
  const live = useSyncExternalStore(
    subscribe,
    () => feed.getSnapshot().get(sessionId)?.permissionMode,
    () => undefined
  )
  const bot = useAgentHubOrbBot()
  const own = bot?.permissionMode ? newChatPermissionMode(bot.agent, bot.permissionMode) : null
  return isAgentChatPermissionMode(live) ? live : isAgentChatPermissionMode(own) ? own : null
}
