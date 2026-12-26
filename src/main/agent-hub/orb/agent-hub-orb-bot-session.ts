import type { AgentChatPermissionMode } from '../../../shared/agent-launch/permissions/agent-chat-permission-mode'
import type { AgentHubOrbConversation, AgentHubOrbSession } from '../../../shared/agent-hub-orb'
import type { Bot } from '../../../shared/bot-types'
import { folderWorkspaceKey } from '../../../shared/workspace/identity/workspace-scope'
import type { StructuredAgentSessionHost } from '../../native-chat/agent-session-wire/host/structured-agent-session-host'
import type { AgentHubLedger } from '../../runtime/agent-hub/agent-hub-ledger'
import { AgentHubError } from '../../runtime/agent-hub/agent-hub-error'
import { agentHubOrbBotSelection, type AgentHubOrbSelection } from './agent-hub-orb-bot-selection'
import {
  agentHubOrbSettingsNeedTransition,
  requireIdleAgentHubOrbSession
} from './agent-hub-orb-settings-transition'
import { releaseAgentHubOrbOperations } from './agent-hub-orb-session-close'
import { listAgentHubOrbConversations } from './agent-hub-orb-history'
import type { AgentSessionRecord } from '../../../shared/agent-session/lifecycle/agent-session-record'

/** The Orb bot and its Home chat, as the session manager drives them. */
export type AgentHubOrbBotChats = {
  find: () => Bot | null
  /** Makes the Orb bot on first use. */
  ensure: () => Promise<Bot>
  ensureChat: (botId: string) => Promise<string>
  resetChat: (botId: string) => Promise<string>
  closeChat: (sessionId: string) => Promise<{ stopped: boolean; reason?: string }>
  /** The ids of the bot's side chats that hold messages: a replaced Home and chats the owner opened. */
  earlierChats: (bot: Bot) => Promise<string[]>
}

/** The Orb bot's Home chat while its tab exists. */
export function agentHubOrbBotSession(
  host: StructuredAgentSessionHost | null | undefined,
  bot: Bot
): AgentHubOrbSession | null {
  const tabId = host && bot.chatSessionId ? host.getSessionTabId(bot.chatSessionId) : null
  return bot.chatSessionId && tabId
    ? {
        sessionId: bot.chatSessionId,
        tabId,
        resumed: false,
        workspaceId: folderWorkspaceKey(bot.folderWorkspaceId)
      }
    : null
}

/** Opens the Orb bot's Home chat, starting a new one when the bot's agent, model or permission changed:
 *  a running chat keeps the ones it started with. */
export async function openAgentHubOrbBotSession(input: {
  host: StructuredAgentSessionHost
  hub: Pick<AgentHubLedger, 'snapshot'>
  chats: AgentHubOrbBotChats
  previous: AgentHubOrbSelection | null
  resumeSessionId?: string | undefined
  fresh?: boolean | undefined
}): Promise<{
  session: AgentHubOrbSession
  mode: AgentChatPermissionMode | null
  created: boolean
  selection: AgentHubOrbSelection
}> {
  const { host, chats, previous } = input
  const before = chats.find()
  if (input.resumeSessionId && input.resumeSessionId !== before?.chatSessionId) {
    throw new AgentHubError('not_found', 'Orb conversation was not found on this host')
  }
  const record = before?.chatSessionId ? host.deps.store.getRecord(before.chatSessionId) : null
  // Only against a selection this app run applied: a chat's record takes the model it ran with, so on
  // the first open it differs from an unset model without anything having changed.
  const current = before ? agentHubOrbBotSelection(before) : null
  const changed =
    previous !== null &&
    current !== null &&
    agentHubOrbSettingsNeedTransition(previous, current, record)
  if (record && changed) {
    await requireIdleAgentHubOrbSession(host, input.hub, record.sessionId)
  }
  const bot = await chats.ensure()
  const selection = agentHubOrbBotSelection(bot)
  // Unset, the bot's chat starts in the app's new-chat default, which is not ours to compare.
  const mode = selection.permission
  const stale =
    record !== null &&
    record.provider === bot.agent &&
    (changed || (mode !== null && record.permissionMode !== mode))
  const sessionId =
    stale || input.fresh ? await chats.resetChat(bot.id) : await chats.ensureChat(bot.id)
  const tabId = host.getSessionTabId(sessionId)
  return {
    session: {
      sessionId,
      ...(tabId ? { tabId } : {}),
      resumed: false,
      workspaceId: folderWorkspaceKey(bot.folderWorkspaceId)
    },
    mode,
    created: before === null,
    selection
  }
}

/** The Orb bot's Home chat, then its earlier chats and the floating chats from before it, which
 *  open as tabs where they ran. */
export async function listAgentHubOrbBotConversations(
  host: StructuredAgentSessionHost,
  chats: AgentHubOrbBotChats,
  bot: Bot,
  floating: AgentSessionRecord[],
  limit: number
): Promise<AgentHubOrbConversation[]> {
  const home = bot.chatSessionId ? host.deps.store.getRecord(bot.chatSessionId) : null
  const earlier = (await chats.earlierChats(bot)).flatMap((sessionId) => {
    const record = host.deps.store.getRecord(sessionId)
    return record ? [record] : []
  })
  const earlierIds = new Set(earlier.map((record) => record.sessionId))
  const archived = new Map(
    [...earlier, ...floating].map((record) => [
      record.sessionId,
      earlierIds.has(record.sessionId)
        ? folderWorkspaceKey(bot.folderWorkspaceId)
        : record.location.workspaceId
    ])
  )
  const listed = await listAgentHubOrbConversations(
    host,
    [...(home ? [home] : []), ...earlier, ...floating],
    limit
  )
  return listed.map((entry) => {
    const workspaceId = archived.get(entry.sessionId)
    return workspaceId
      ? {
          ...entry,
          archivedWorkspaceId: workspaceId,
          ...(earlierIds.has(entry.sessionId) ? { earlier: true } : {})
        }
      : entry
  })
}

/** Stops the Home chat (its history stays) and frees the operations it held. */
export async function closeAgentHubOrbBotChat(
  runtime: object,
  chats: AgentHubOrbBotChats,
  sessionId: string
): Promise<void> {
  const closed = await chats.closeChat(sessionId)
  if (!closed.stopped) {
    throw new AgentHubError('invalid_argument', 'Orb conversation could not be closed')
  }
  releaseAgentHubOrbOperations(runtime, sessionId)
}

/** A bot chat keeps running after its tab closes, so it is closed by the bot, not by the tab. */
export async function closeAgentHubOrbBotHome(
  runtime: object,
  host: StructuredAgentSessionHost,
  chats: AgentHubOrbBotChats,
  bot: Bot
): Promise<void> {
  if (bot.chatSessionId && host.deps.store.getConversation(bot.chatSessionId)) {
    await closeAgentHubOrbBotChat(runtime, chats, bot.chatSessionId)
  }
}
