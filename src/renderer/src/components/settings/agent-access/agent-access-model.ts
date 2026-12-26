import {
  AGENT_SETTINGS_GROUPS,
  AGENT_SETTINGS_GROUP_DEFAULTS,
  normalizeAgentSettingsAccess,
  type AgentSettingsAccess,
  type AgentSettingsAccessLevel,
  type AgentSettingsActorKind,
  type AgentSettingsGroupId
} from '../../../../../shared/agent-settings-access/agent-settings-access'
import { AGENT_SETTINGS_REGISTRY } from '../../../../../shared/agent-settings-access/agent-settings-registry'

export { AGENT_SETTINGS_GROUPS }

export function columnLevel(
  access: AgentSettingsAccess,
  group: AgentSettingsGroupId,
  actor: AgentSettingsActorKind
): AgentSettingsAccessLevel {
  return access.groups?.[group]?.[actor] ?? AGENT_SETTINGS_GROUP_DEFAULTS[group][actor]
}

export function withColumnLevel(
  access: AgentSettingsAccess,
  group: AgentSettingsGroupId,
  actor: AgentSettingsActorKind,
  level: AgentSettingsAccessLevel
): AgentSettingsAccess {
  return normalizeAgentSettingsAccess({
    ...access,
    groups: { ...access.groups, [group]: { ...access.groups?.[group], [actor]: level } }
  })
}

/** `null` removes the override so the bot follows the Bots column again. */
export function withBotOverride(
  access: AgentSettingsAccess,
  botId: string,
  group: AgentSettingsGroupId,
  level: AgentSettingsAccessLevel | null
): AgentSettingsAccess {
  const { [group]: _removed, ...rest } = access.botOverrides?.[botId] ?? {}
  const next = level === null ? rest : { ...rest, [group]: level }
  const { [botId]: _bot, ...others } = access.botOverrides ?? {}
  return normalizeAgentSettingsAccess({
    ...access,
    botOverrides: Object.keys(next).length > 0 ? { ...others, [botId]: next } : others
  })
}

export function keyLabelsForGroup(group: AgentSettingsGroupId): string[] {
  return AGENT_SETTINGS_REGISTRY.filter((entry) => entry.group === group).map(
    (entry) => entry.label
  )
}
