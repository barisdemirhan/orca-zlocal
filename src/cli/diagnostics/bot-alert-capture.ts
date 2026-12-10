import {
  BotAlertCaptureParams,
  type BotAlertCaptureSnapshot
} from '../../shared/diagnostics/bot-alert-capture'
import type { CommandHandler } from '../dispatch/dispatch'
import { printResult } from '../output/command-result-output'

const captureCommand =
  (action: 'start' | 'read' | 'stop'): CommandHandler =>
  async ({ client, flags, json }) => {
    if (client.isRemote) {
      throw new Error('Bot alert capture requires the local Mac owner CLI')
    }
    const params = BotAlertCaptureParams.parse(
      action === 'start'
        ? {
            action,
            hostId: flags.get('bot-host'),
            botId: flags.get('bot'),
            seconds: Number(flags.get('seconds'))
          }
        : { action, captureId: flags.get('capture') }
    )
    const result = await client.call<BotAlertCaptureSnapshot>('diagnostics.botAlerts', params)
    printResult(result, json, (snapshot) => JSON.stringify(snapshot, null, 2))
  }

export const BOT_ALERT_CAPTURE_HANDLERS = {
  'diagnostics bot-alerts start': captureCommand('start'),
  'diagnostics bot-alerts read': captureCommand('read'),
  'diagnostics bot-alerts stop': captureCommand('stop')
}
