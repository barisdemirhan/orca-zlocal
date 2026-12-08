/** How freely agents or bots may change one group of Orca settings through the CLI. */
export const AGENT_SETTINGS_ACCESS_LEVELS = ['free', 'ask', 'off'] as const
export type AgentSettingsAccessLevel = (typeof AGENT_SETTINGS_ACCESS_LEVELS)[number]

export const AGENT_SETTINGS_GROUPS = ['look', 'chat', 'self', 'notify', 'flow', 'cleanup'] as const
export type AgentSettingsGroupId = (typeof AGENT_SETTINGS_GROUPS)[number]

/** `agent`: any agent the user runs; `bot`: a bot acting from its own chat. */
export type AgentSettingsActorKind = 'agent' | 'bot'

export type AgentSettingsGroupAccess = Partial<
  Record<AgentSettingsActorKind, AgentSettingsAccessLevel>
>

/** Saved choices; anything absent falls back to AGENT_SETTINGS_GROUP_DEFAULTS. */
export type AgentSettingsAccess = {
  groups?: Partial<Record<AgentSettingsGroupId, AgentSettingsGroupAccess>>
  /** Per-bot levels that replace the Bots column for that bot. */
  botOverrides?: Record<string, Partial<Record<AgentSettingsGroupId, AgentSettingsAccessLevel>>>
}

export const AGENT_SETTINGS_GROUP_DEFAULTS: Record<
  AgentSettingsGroupId,
  Record<AgentSettingsActorKind, AgentSettingsAccessLevel>
> = {
  look: { agent: 'free', bot: 'free' },
  chat: { agent: 'free', bot: 'free' },
  self: { agent: 'ask', bot: 'ask' },
  notify: { agent: 'ask', bot: 'ask' },
  flow: { agent: 'ask', bot: 'ask' },
  cleanup: { agent: 'ask', bot: 'ask' }
}

export function isAgentSettingsAccessLevel(value: unknown): value is AgentSettingsAccessLevel {
  return AGENT_SETTINGS_ACCESS_LEVELS.some((level) => level === value)
}

export function isAgentSettingsGroupId(value: unknown): value is AgentSettingsGroupId {
  return AGENT_SETTINGS_GROUPS.some((group) => group === value)
}

export type AgentSettingsActor = { kind: 'agent' } | { kind: 'bot'; botId: string }

/** The level that applies to this actor for this group: bot override, then column, then default. */
export function resolveAgentSettingsAccess(
  access: AgentSettingsAccess | null | undefined,
  actor: AgentSettingsActor,
  group: AgentSettingsGroupId
): AgentSettingsAccessLevel {
  if (actor.kind === 'bot') {
    const override = access?.botOverrides?.[actor.botId]?.[group]
    if (isAgentSettingsAccessLevel(override)) {
      return override
    }
  }
  const saved = access?.groups?.[group]?.[actor.kind]
  return isAgentSettingsAccessLevel(saved)
    ? saved
    : AGENT_SETTINGS_GROUP_DEFAULTS[group][actor.kind]
}

/** Drops unknown groups, actors and levels so a hand-edited profile cannot widen access by accident. */
export function normalizeAgentSettingsAccess(value: unknown): AgentSettingsAccess {
  if (!value || typeof value !== 'object') {
    return {}
  }
  const raw: { groups?: unknown; botOverrides?: unknown } = value
  const groups: NonNullable<AgentSettingsAccess['groups']> = {}
  if (raw.groups && typeof raw.groups === 'object') {
    for (const [group, levels] of Object.entries(raw.groups)) {
      if (!isAgentSettingsGroupId(group) || !levels || typeof levels !== 'object') {
        continue
      }
      const entry: AgentSettingsGroupAccess = {}
      const rawLevels: { agent?: unknown; bot?: unknown } = levels
      if (isAgentSettingsAccessLevel(rawLevels.agent)) {
        entry.agent = rawLevels.agent
      }
      if (isAgentSettingsAccessLevel(rawLevels.bot)) {
        entry.bot = rawLevels.bot
      }
      groups[group] = entry
    }
  }
  const botOverrides: NonNullable<AgentSettingsAccess['botOverrides']> = {}
  if (raw.botOverrides && typeof raw.botOverrides === 'object') {
    for (const [botId, levels] of Object.entries(raw.botOverrides)) {
      if (!botId || !levels || typeof levels !== 'object') {
        continue
      }
      const entry: Partial<Record<AgentSettingsGroupId, AgentSettingsAccessLevel>> = {}
      for (const [group, level] of Object.entries(levels)) {
        if (isAgentSettingsGroupId(group) && isAgentSettingsAccessLevel(level)) {
          entry[group] = level
        }
      }
      if (Object.keys(entry).length > 0) {
        botOverrides[botId] = entry
      }
    }
  }
  return { groups, botOverrides }
}

/** How a CLI value string is read; the main process parses and validates before writing. */
export type AgentSettingValueKind =
  | { type: 'boolean' }
  | { type: 'enum'; choices: readonly (string | number)[] }
  | { type: 'int'; min: number; max: number }
  | { type: 'string'; maxLength: number }
  /** A TUI agent id, `blank`, or `none` (stored as null). */
  | { type: 'tui-agent' }

/**
 * Where a key lives. `store`: a GlobalSettings key the renderer owns, written with the store.
 * `client`: written through runtime.updateClientSettings so host side effects run.
 * `nested`: one field of an object setting; the writer merges it into the current object.
 * `bot`: a field of the caller's bot (or the bot named with --bot).
 */
export type AgentSettingTarget =
  | { kind: 'store'; setting: string }
  | { kind: 'client'; setting: string }
  | { kind: 'nested'; setting: string; path: readonly string[]; via: 'store' | 'client' }
  | { kind: 'bot'; field: 'model' | 'effort' | 'fastMode' | 'name' | 'paused' }

export type AgentSettingEntry = {
  /** The dotted name used by `orca settings get/set`. */
  key: string
  group: AgentSettingsGroupId
  value: AgentSettingValueKind
  target: AgentSettingTarget
  /** English label for list output; the Settings pane translates its own. */
  label: string
}

/** One CLI change, saved for the Settings pane's "Recent changes" list and its undo. */
export type AgentSettingsChangeEntry = {
  id: string
  at: number
  key: string
  label: string
  actor: { kind: AgentSettingsActorKind; botId?: string; name?: string }
  /** The bot a `bot.*` key changed, which an agent may name apart from itself. */
  targetBotId?: string
  before: unknown
  after: unknown
  /** `free`: applied at once; `approved`: applied after the user approved it. */
  via: 'free' | 'approved'
  undone?: boolean
}

/** A bot's saved "Approve and always allow" for one group; the user removes it in Settings. */
export type AgentSettingsAllowanceEntry = {
  botId: string
  botName: string
  group: AgentSettingsGroupId
  at: number
}

export type AgentSettingsLogResult = {
  changes: AgentSettingsChangeEntry[]
  allowances: AgentSettingsAllowanceEntry[]
}
