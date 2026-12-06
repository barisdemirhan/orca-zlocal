import { defineMethod, InvalidArgumentError } from '../../core'
import { toPairedMemoryReply } from '../../../../memory/memory-snapshot-paired-reply'
import { BotAlertCaptureParams } from '../../../../../shared/diagnostics/bot-alert-capture'
import { callBotAlertCaptureHost } from '../../../../diagnostics/bot-alert-capture-host'

export const DIAGNOSTICS_METHODS = [
  defineMethod({
    name: 'diagnostics.botAlerts',
    permission: 'workspace',
    share: 'not-shared',
    params: BotAlertCaptureParams,
    handler: async (params, context) => {
      if (
        context.caller?.kind !== 'local-cli' ||
        context.callerScope?.kind !== 'owner' ||
        context.plugin ||
        context.pairedDeviceId ||
        context.clientKind
      ) {
        throw new InvalidArgumentError(
          'Bot alert capture is available only through the local owner CLI'
        )
      }
      return callBotAlertCaptureHost(params)
    }
  }),
  defineMethod({
    name: 'diagnostics.memory',
    permission: 'workspace',
    share: 'not-shared',
    params: null,
    handler: async (_params, { runtime, caller }) => {
      // Paired machines get terminals only, as before; chat detail stays on this machine for now.
      const snapshot = await runtime.getMemorySnapshot()
      return caller?.kind === 'local-cli' || caller?.kind === 'desktop'
        ? snapshot
        : toPairedMemoryReply(snapshot)
    }
  })
]
