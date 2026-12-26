import type { Bot } from '../../../../../shared/bot-types'
import {
  normalizeAgentSettingsAccess,
  resolveAgentSettingsAccess,
  type AgentSettingEntry,
  type AgentSettingsAccessLevel,
  type AgentSettingsActor
} from '../../../../../shared/agent-settings-access/agent-settings-access'
import {
  AGENT_SETTINGS_LOCKED,
  agentSettingEntry,
  isLockedAgentSettingKey
} from '../../../../../shared/agent-settings-access/agent-settings-keys'
import { AGENT_SETTINGS_REGISTRY } from '../../../../../shared/agent-settings-access/agent-settings-registry'
import { botOfSession } from '../../../../bots/bot-session-tabs'
import { sessionCallerOf } from '../../../orchestration/addressing/orchestration-caller-identity'
import { isAgentRpcCaller } from '../../callers/rpc-caller-identity'
import { InvalidArgumentError, type RpcContext } from '../../core'
import { isPersonCaller } from '../orchestration/access/worker-approval-access'
import { isBotGroupAllowed } from './agent-settings-log'

export type SettingsCaller =
  | { kind: 'person' }
  | { kind: 'agent'; sessionId?: string }
  | { kind: 'bot'; bot: Bot; sessionId: string }
  /** Anyone else (a plugin, a phone, a Look around run): may read, never write. */
  | { kind: 'other'; reason: string }

type PolicyContext = Pick<
  RpcContext,
  | 'runtime'
  | 'caller'
  | 'orchestrationCaller'
  | 'pairedDeviceId'
  | 'clientKind'
  | 'clientCapabilities'
>

/** A bot is known only by the session the host verified, never by a claimed id. */
export function resolveSettingsCaller(context: PolicyContext): SettingsCaller {
  if (isPersonCaller(context)) {
    return { kind: 'person' }
  }
  const { runtime } = context
  const sessionId =
    context.pairedDeviceId === undefined
      ? sessionCallerOf(context.orchestrationCaller)?.sessionId
      : undefined
  if (sessionId) {
    if (runtime.lookAround.botOfLook(sessionId) || runtime.lookAround.botOfTidyUp(sessionId)) {
      return { kind: 'other', reason: 'Look around and Tidy-up runs cannot change settings.' }
    }
    const bot = botOfSession(runtime.bots, sessionId)
    if (bot && runtime.bots.enabled(bot)) {
      return { kind: 'bot', bot, sessionId }
    }
  }
  return isAgentRpcCaller(context.caller)
    ? { kind: 'agent', sessionId }
    : { kind: 'other', reason: 'Only an agent or a bot can change settings from the CLI.' }
}

export function policyActor(caller: SettingsCaller, botId?: string): AgentSettingsActor {
  return caller.kind === 'bot' ? { kind: 'bot', botId: botId ?? caller.bot.id } : { kind: 'agent' }
}

/** The level for this caller and group, as saved now; a person is read as the agent column. */
export function levelFor(
  runtime: PolicyContext['runtime'],
  caller: SettingsCaller,
  group: AgentSettingEntry['group']
): AgentSettingsAccessLevel {
  const access = normalizeAgentSettingsAccess(runtime.readGlobalSettings()?.agentSettingsAccess)
  const actor = policyActor(caller)
  const level = resolveAgentSettingsAccess(access, actor, group)
  return level === 'ask' && actor.kind === 'bot' && isBotGroupAllowed(actor.botId, group)
    ? 'free'
    : level
}

const LIST_HINT = 'Run `orca settings list` to see the keys.'

/** The registry entry for a key, or why it cannot be changed. */
export function settingEntryOrRefusal(
  key: string
): { entry: AgentSettingEntry } | { reason: string } {
  if (isLockedAgentSettingKey(key)) {
    const locked = AGENT_SETTINGS_LOCKED.find(
      (item) => key === item.key || key.startsWith(`${item.key}.`)
    )
    return { reason: `Change ${locked?.label ?? key} from the Orca desktop app.` }
  }
  const entry = agentSettingEntry(key)
  return entry ? { entry } : { reason: `Unknown setting ${key}. ${LIST_HINT}` }
}

/** settings.update wire keys that the registry covers, with the group that gates each. */
const WIRE_KEY_GROUPS: ReadonlyMap<string, AgentSettingEntry['group']> = new Map(
  AGENT_SETTINGS_REGISTRY.flatMap((entry): [string, AgentSettingEntry['group']][] => {
    const { target } = entry
    if (target.kind === 'client') {
      return [[target.setting, entry.group]]
    }
    if (target.kind === 'nested' && target.via === 'client') {
      return [
        [target.setting === 'notifications' ? 'hostNotifications' : target.setting, entry.group]
      ]
    }
    return []
  })
)

const DESKTOP_ONLY_AGENT_SETTING = 'Change this from the Orca desktop app.'

const DESKTOP_ONLY_AGENT_KEYS = ['agentDefaultArgs', 'agentDefaultEnv', 'nativeChatPermissionMode']

/** Default arguments, environment and permissions widen what every launched agent may do. */
export function humanOnly<T>(caller: RpcContext['caller'], params: T): T {
  if (isAgentRpcCaller(caller)) {
    throw new InvalidArgumentError(DESKTOP_ONLY_AGENT_SETTING)
  }
  return params
}

/** Upstream's person-only keys, kept out of client-ui.ts for its line limit. */
export function assertPersonOnlySettings(
  params: { giteaApiBaseUrl?: unknown; workspaceDir?: unknown },
  notPerson: boolean
): void {
  // The URL names the server that receives ORCA_GITEA_TOKEN, so only a person may repoint it.
  if (params.giteaApiBaseUrl !== undefined && notPerson) {
    throw new InvalidArgumentError('Change the Gitea server URL from Orca Settings.')
  }
  // Redirecting the workspace root changes where host worktrees live, so only a person may change it.
  if (params.workspaceDir !== undefined && notPerson) {
    throw new InvalidArgumentError('Change the workspace folder from Orca Settings.')
  }
}

/** Agent callers: launch arguments, environment and permissions stay desktop-only; the rest follows Agent access. */
export function agentChecked<T extends Record<string, unknown>>(
  runtime: PolicyContext['runtime'],
  caller: RpcContext['caller'],
  params: T
): T {
  if (!isAgentRpcCaller(caller)) {
    return params
  }
  if (DESKTOP_ONLY_AGENT_KEYS.some((key) => params[key] !== undefined)) {
    humanOnly(caller, params)
  }
  assertAgentSettingsUpdateAllowed(runtime, params)
  return params
}

/** A direct settings.update from an agent may touch registry keys only where its group is Free. */
export function assertAgentSettingsUpdateAllowed(
  runtime: PolicyContext['runtime'],
  params: Record<string, unknown>
): void {
  for (const [key, value] of Object.entries(params)) {
    const group = value === undefined ? undefined : WIRE_KEY_GROUPS.get(key)
    if (group && levelFor(runtime, { kind: 'agent' }, group) !== 'free') {
      throw new InvalidArgumentError(
        `Use \`orca settings set\` for ${key}; Agent access in Orca Settings decides whether it needs approval.`
      )
    }
  }
}
