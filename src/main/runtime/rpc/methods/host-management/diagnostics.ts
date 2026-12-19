import { DiagnosticsMemoryParams } from '../../../../../shared/rpc-contract/host-management/diagnostics-memory-params'
import { defineMethod, InvalidArgumentError } from '../../core'
import { toPairedMemoryReply } from '../../../../memory/memory-snapshot-paired-reply'
import { BotAlertCaptureParams } from '../../../../../shared/diagnostics/bot-alert-capture'
import { callBotAlertCaptureHost } from '../../../../diagnostics/bot-alert-capture-host'

export const BOT_ALERTS_METHOD = defineMethod({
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
})

export const DIAGNOSTICS_METHODS = [
  BOT_ALERTS_METHOD,
  defineMethod({
    name: 'diagnostics.memory',
    permission: 'workspace',
    share: 'not-shared',
    params: DiagnosticsMemoryParams,
    handler: async (params, { runtime, caller }) => {
      const snapshot = await runtime.getMemorySnapshot()
      if (caller?.kind === 'local-cli' || caller?.kind === 'desktop') {
        return snapshot
      }
      // Paired machines get terminals only unless they opt in with includeAgents: true.
      return toPairedMemoryReply(snapshot, { includeAgents: params.includeAgents === true })
    }
  })
]
