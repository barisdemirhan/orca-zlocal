import type { CommandHandler } from '../dispatch/dispatch'
import { getOptionalStringFlag } from '../arguments/flags'
import { printResult } from '../output/command-result-output'
import { RuntimeClientError } from '../runtime/connection/types'
import type {
  AgentSettingListItem,
  AgentSettingsListResult,
  AgentSettingsSetResult
} from '../../shared/agent-settings-access/agent-settings-results'
import { failOnRefusal, formatOutcomes, settingsCaller } from './settings'

function exclusive(
  flags: Map<string, string | boolean>,
  yes: string,
  no: string
): boolean | undefined {
  const on = flags.get(yes) === true
  const off = flags.get(no) === true
  if (on && off) {
    throw new RuntimeClientError('invalid_argument', `Use --${yes} or --${no}, not both`)
  }
  return on ? true : off ? false : undefined
}

function botChanges(
  flags: Map<string, string | boolean>
): { key: string; value: string | boolean }[] {
  const fast = exclusive(flags, 'fast', 'no-fast')
  const paused = exclusive(flags, 'pause', 'resume')
  const text = (flag: string, key: string) => {
    const value = getOptionalStringFlag(flags, flag)
    return value === undefined ? [] : [{ key, value }]
  }
  return [
    ...text('model', 'bot.model'),
    ...text('effort', 'bot.effort'),
    ...(fast === undefined ? [] : [{ key: 'bot.fastMode', value: fast }]),
    ...text('name', 'bot.name'),
    ...(paused === undefined ? [] : [{ key: 'bot.paused', value: paused }])
  ]
}

export const BOT_SETTINGS_HANDLERS: Record<string, CommandHandler> = {
  'bot show': async ({ flags, client, json }) => {
    const bot = getOptionalStringFlag(flags, 'bot')
    const result = await client.call<AgentSettingsListResult>('agentSettings.list', {
      ...settingsCaller(),
      ...(bot ? { botId: bot } : {})
    })
    const items: AgentSettingListItem[] = result.result.settings.filter((item) =>
      item.key.startsWith('bot.')
    )
    // Every bot has a name, so a missing one means this command found no bot to show.
    if (!items.some((item) => item.key === 'bot.name' && item.value)) {
      throw new RuntimeClientError(
        'invalid_argument',
        'No bot to show. Run this from a bot chat or pass --bot <id>.'
      )
    }
    printResult({ ...result, result: { ...result.result, settings: items } }, json, (value) =>
      value.settings.map((item) => `${item.key.slice(4)}: ${item.value ?? '-'}`).join('\n')
    )
  },
  'bot set': async ({ flags, client, json }) => {
    const changes = botChanges(flags)
    if (changes.length === 0) {
      throw new RuntimeClientError(
        'invalid_argument',
        'Nothing to change. Pass --model, --effort, --fast, --name or --pause.'
      )
    }
    const bot = getOptionalStringFlag(flags, 'bot')
    const result = await client.call<AgentSettingsSetResult>('agentSettings.set', {
      ...settingsCaller(),
      changes,
      ...(bot ? { botId: bot } : {}),
      ...(flags.get('wait') === true ? { wait: true } : {})
    })
    printResult(result, json, formatOutcomes)
    failOnRefusal(result.result)
  }
}
