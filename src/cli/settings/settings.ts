import type { CommandHandler } from '../dispatch/dispatch'
import { getOptionalStringFlag, getRequiredStringFlag } from '../arguments/flags'
import { printResult } from '../output/command-result-output'
import { RuntimeClientError } from '../runtime/connection/types'
import { callerChat } from '../automations/automation-caller-chat'
import { getCallerTerminalHandle } from '../caller-terminal-handle'
import type { AgentSettingsLogResult } from '../../shared/agent-settings-access/agent-settings-access'
import type {
  AgentSettingChangeOutcome,
  AgentSettingListItem,
  AgentSettingsListResult,
  AgentSettingsSetResult
} from '../../shared/agent-settings-access/agent-settings-results'

const LEVEL_TEXT = { free: 'free', ask: 'asks you', off: 'off' } as const

const show = (value: unknown): string => (value === undefined ? '-' : String(value))

function table(rows: string[][]): string {
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => row[column].length)))
  return rows
    .map((row) =>
      row
        .map((cell, column) => cell.padEnd(widths[column]))
        .join('  ')
        .trimEnd()
    )
    .join('\n')
}

export function formatSettingsList(value: AgentSettingsListResult): string {
  const rows = [
    ['KEY', 'VALUE', 'ACCESS', 'TAKES'],
    ...value.settings.map((item) => [
      item.key,
      show(item.value),
      LEVEL_TEXT[item.level],
      item.accepts
    ])
  ]
  const locked = value.locked.map((item) => `  ${item.key}  (${item.label})`)
  return [table(rows), '', 'Locked (change these in the Orca desktop app):', ...locked].join('\n')
}

export function formatSettingItem(item: AgentSettingListItem): string {
  return `${item.key} = ${show(item.value)}  (${LEVEL_TEXT[item.level]}; takes ${item.accepts})`
}

export function formatOutcomes(value: AgentSettingsSetResult): string {
  return value.results.map(formatOutcome).join('\n')
}

function formatOutcome(outcome: AgentSettingChangeOutcome): string {
  switch (outcome.status) {
    case 'applied':
      return outcome.unchanged
        ? `${outcome.key} is already ${show(outcome.after)}`
        : `${outcome.key}: ${show(outcome.before)} -> ${show(outcome.after)}`
    case 'pending':
      return `${outcome.key}: waiting for the user to approve (request ${outcome.requestId}). Orca applies it when they do.`
    case 'refused':
      return `${outcome.key}: refused. ${outcome.reason ?? ''}`.trimEnd()
  }
}

/** A refusal is a failed command, so scripts and agents see a non-zero exit. */
export function failOnRefusal(value: AgentSettingsSetResult): void {
  const refused = value.results.find((outcome) => outcome.status === 'refused')
  if (refused) {
    process.exitCode = 1
  }
}

/** The chat or terminal this command runs from, so Orca can tell who asks and where to show approval. */
export function settingsCaller(): { callerSessionId?: string; callerTerminalHandle?: string } {
  const callerTerminalHandle = getCallerTerminalHandle()
  return { ...callerChat(), ...(callerTerminalHandle ? { callerTerminalHandle } : {}) }
}

export const SETTINGS_HANDLERS: Record<string, CommandHandler> = {
  'settings list': async ({ flags, client, json }) => {
    const bot = getOptionalStringFlag(flags, 'bot')
    const result = await client.call<AgentSettingsListResult>('agentSettings.list', {
      ...settingsCaller(),
      ...(flags.get('writable') === true ? { writable: true } : {}),
      ...(bot ? { botId: bot } : {})
    })
    printResult(result, json, formatSettingsList)
  },
  'settings get': async ({ flags, client, json }) => {
    const bot = getOptionalStringFlag(flags, 'bot')
    const result = await client.call<AgentSettingListItem>('agentSettings.get', {
      ...settingsCaller(),
      key: getRequiredStringFlag(flags, 'key'),
      ...(bot ? { botId: bot } : {})
    })
    printResult(result, json, formatSettingItem)
  },
  'settings set': async ({ flags, client, json }) => {
    const bot = getOptionalStringFlag(flags, 'bot')
    const value = flags.get('value')
    if (typeof value !== 'string') {
      throw new RuntimeClientError(
        'invalid_argument',
        'Missing value: orca settings set <key> <value>'
      )
    }
    const result = await client.call<AgentSettingsSetResult>('agentSettings.set', {
      ...settingsCaller(),
      changes: [{ key: getRequiredStringFlag(flags, 'key'), value }],
      ...(bot ? { botId: bot } : {}),
      ...(flags.get('wait') === true ? { wait: true } : {})
    })
    printResult(result, json, formatOutcomes)
    failOnRefusal(result.result)
  },
  'settings log': async ({ client, json }) => {
    const result = await client.call<AgentSettingsLogResult>('agentSettings.log')
    printResult(result, json, (value) =>
      value.changes.length === 0
        ? 'No settings were changed from the CLI since Orca started.'
        : table(
            value.changes.map((change) => [
              new Date(change.at).toLocaleTimeString(),
              change.actor.name ?? change.actor.kind,
              change.key,
              `${show(change.before)} -> ${show(change.after)}`,
              change.undone ? 'undone' : change.via
            ])
          )
    )
  }
}
