import type { AgentSettingsAccessLevel, AgentSettingsGroupId } from './agent-settings-access'

/** RPC methods whose calling chat the host verifies, so a bot is told from an agent. */
export const AGENT_SETTINGS_SESSION_METHOD_NAMES = [
  'agentSettings.list',
  'agentSettings.get',
  'agentSettings.set'
] as const

export type AgentSettingValue = string | number | boolean | null

export type AgentSettingListItem = {
  key: string
  group: AgentSettingsGroupId
  label: string
  /** Absent for a bot key when no bot is named. */
  value?: AgentSettingValue
  level: AgentSettingsAccessLevel
  /** What the key takes, e.g. `true|false` or `list|classic`. */
  accepts: string
}

export type AgentSettingsListResult = {
  settings: AgentSettingListItem[]
  locked: { key: string; label: string }[]
}

export type AgentSettingsGetResult = AgentSettingListItem

export type AgentSettingChangeOutcome = {
  key: string
  status: 'applied' | 'pending' | 'refused'
  before?: AgentSettingValue
  after?: AgentSettingValue
  /** Set when `applied` changed nothing because the value was already there. */
  unchanged?: true
  reason?: string
  /** The Agent Hub question waiting for the user, for `pending`. */
  requestId?: string
}

export type AgentSettingsSetResult = { results: AgentSettingChangeOutcome[] }
