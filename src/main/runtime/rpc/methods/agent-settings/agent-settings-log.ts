import { randomUUID } from 'node:crypto'
import type { AgentSettingsChangeEntry } from '../../../../../shared/agent-settings-access/agent-settings-access'

const LOG_LIMIT = 50

let entries: AgentSettingsChangeEntry[] = []

/** In memory only: the Settings pane's Recent changes list resets when Orca restarts. */
export function recordAgentSettingsChange(
  entry: Omit<AgentSettingsChangeEntry, 'id' | 'at'>
): AgentSettingsChangeEntry {
  const recorded = { ...entry, id: randomUUID(), at: Date.now() }
  entries = [recorded, ...entries].slice(0, LOG_LIMIT)
  return recorded
}

export function listAgentSettingsChanges(): AgentSettingsChangeEntry[] {
  return entries.map((entry) => ({ ...entry }))
}

export function findAgentSettingsChange(id: string): AgentSettingsChangeEntry | undefined {
  return entries.find((entry) => entry.id === id)
}

export function markAgentSettingsUndone(id: string): void {
  entries = entries.map((entry) => (entry.id === id ? { ...entry, undone: true } : entry))
}

// Allowances a user granted from an approval card; never saved, so a restart revokes them.
const allowances = new Set<string>()

export function allowBotGroupUntilRestart(botId: string, group: string): void {
  allowances.add(`${botId}:${group}`)
}

export function isBotGroupAllowed(botId: string, group: string): boolean {
  return allowances.has(`${botId}:${group}`)
}
