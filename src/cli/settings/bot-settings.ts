import type { CommandHandler } from '../dispatch/dispatch'
import { getOptionalStringFlag } from '../arguments/flags'
import { printResult } from '../output/command-result-output'
import { RuntimeClientError } from '../runtime/connection/types'
import type {
  AgentSettingListItem,
  AgentSettingsListResult
} from '../../shared/agent-settings-access/agent-settings-results'
import { settingsCaller } from './settings'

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
  }
}
