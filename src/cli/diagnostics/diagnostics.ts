import type { MemorySnapshot } from '../../shared/diagnostics/process-stats-types'
import type { CommandHandler } from '../dispatch/dispatch'
import { formatMemorySnapshot } from './memory-snapshot-format'
import { printResult } from '../output/command-result-output'
import { TERMINAL_DAEMON_HANDLERS } from '../terminals/terminal-daemon'
import { BOT_ALERT_CAPTURE_HANDLERS } from './bot-alert-capture'

export const DIAGNOSTICS_HANDLERS: Record<string, CommandHandler> = {
  'diagnostics memory': async ({ client, json }) => {
    const result = await client.call<MemorySnapshot>('diagnostics.memory')
    printResult(result, json, formatMemorySnapshot)
  },
  ...TERMINAL_DAEMON_HANDLERS,
  ...BOT_ALERT_CAPTURE_HANDLERS
}
