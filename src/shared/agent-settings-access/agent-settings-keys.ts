import type { AgentSettingEntry } from './agent-settings-access'
import { AGENT_SETTINGS_REGISTRY } from './agent-settings-registry'

/**
 * Never writable from the CLI, whatever the access settings say: these widen an agent's own reach.
 * Listed so `orca settings set` can say why, and the Settings pane can show the locked row.
 */
export const AGENT_SETTINGS_LOCKED: readonly { key: string; label: string }[] = [
  { key: 'chat.permissionMode', label: 'Chat permission mode' },
  { key: 'agents.defaultArgs', label: 'Agent default arguments' },
  { key: 'agents.defaultEnv', label: 'Agent default environment' },
  { key: 'bot.permissionMode', label: 'Bot permission mode' },
  { key: 'bot.members', label: 'Who can ask a bot' },
  { key: 'bot.shares', label: 'Team shares' },
  { key: 'bot.secrets', label: 'Project secrets' },
  { key: 'bot.connectors', label: 'Slack, Linear, GitHub and Discord links' },
  { key: 'bot.repos', label: 'Bot repositories and skill projects' },
  { key: 'accounts', label: 'Accounts and account switching' },
  { key: 'pairing', label: 'Pairing and servers' },
  { key: 'agentAccess', label: 'This access panel' }
]

const REGISTRY_BY_KEY = new Map(AGENT_SETTINGS_REGISTRY.map((entry) => [entry.key, entry]))

export function agentSettingEntry(key: string): AgentSettingEntry | undefined {
  return REGISTRY_BY_KEY.get(key)
}

export function isLockedAgentSettingKey(key: string): boolean {
  return AGENT_SETTINGS_LOCKED.some(
    (locked) => key === locked.key || key.startsWith(`${locked.key}.`)
  )
}

export type ParsedAgentSettingValue =
  | { ok: true; value: string | number | boolean | null }
  | { ok: false; error: string }

/** Parses a CLI string (or an already-typed JSON value) for this entry. */
export function parseAgentSettingValue(
  entry: AgentSettingEntry,
  raw: unknown,
  isTuiAgent: (value: string) => boolean
): ParsedAgentSettingValue {
  const text = typeof raw === 'string' ? raw.trim() : raw
  switch (entry.value.type) {
    case 'boolean':
      if (text === true || text === 'true' || text === 'on') {
        return { ok: true, value: true }
      }
      if (text === false || text === 'false' || text === 'off') {
        return { ok: true, value: false }
      }
      return { ok: false, error: `${entry.key} takes true or false` }
    case 'enum': {
      const match = entry.value.choices.find((choice) => String(choice) === String(text))
      return match === undefined
        ? { ok: false, error: `${entry.key} takes one of: ${entry.value.choices.join(', ')}` }
        : { ok: true, value: match }
    }
    case 'int': {
      const number = typeof text === 'number' ? text : Number(text)
      return Number.isInteger(number) && number >= entry.value.min && number <= entry.value.max
        ? { ok: true, value: number }
        : {
            ok: false,
            error: `${entry.key} takes a whole number from ${entry.value.min} to ${entry.value.max}`
          }
    }
    case 'string':
      return typeof text === 'string' && text.length > 0 && text.length <= entry.value.maxLength
        ? { ok: true, value: text }
        : { ok: false, error: `${entry.key} takes text up to ${entry.value.maxLength} characters` }
    case 'tui-agent':
      if (text === 'none' || text === null) {
        return { ok: true, value: null }
      }
      return typeof text === 'string' && (text === 'blank' || isTuiAgent(text))
        ? { ok: true, value: text }
        : { ok: false, error: `${entry.key} takes an agent id, blank or none` }
  }
}
