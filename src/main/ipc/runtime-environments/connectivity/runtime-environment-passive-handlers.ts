import { relayedWslHostCall } from '../relayed-wsl/relayed-wsl-host-calls'
import { manuallyDisconnectedResponse } from '../requests/runtime-environment-call-failure'
import { ipcMain } from 'electron'
import { resolveEnvironment } from '../../../../shared/remote-runtime/host-store/runtime-environment-store'
import type { RuntimeRpcResponse } from '../../../../shared/remote-runtime/rpc/runtime-rpc-envelope'
import type { RuntimeStatus } from '../../../../shared/remote-runtime/session-graph/runtime-session-contracts'
import { isRuntimeEnvironmentManuallyDisconnected } from './runtime-environment-manual-disconnect'
import {
  answerSharedHostFirst,
  sharedHostEndedAnswer
} from '../requests/runtime-environment-shared-hosts'
import { getRuntimeEnvironmentStatus } from '../status/runtime-environment-status-probe'
import {
  answerTeammateViewCall,
  answerTeammateViewStatus,
  isHostWindowDocument
} from '../teammate-view/teammate-view-channel'
import { isTeammateViewSelector } from '../../../bots/team-share/teammate-view-caller'
import { observeWslOrcadHostResponse } from '../../../wsl/orcad/wsl-orcad-host-environments'
import { getActiveTeamCapabilities } from '../../../orca-profiles/cloud-auth/active-team-capabilities'
import type { RemoteServerPolicySettingsReader } from '../../../updater/releases/remote-server-release-policy'
import {
  callFromWindow,
  type RecordRuntimeEnvironmentAnswer,
  type WindowCallArgs
} from './runtime-environment-window-call'

export function registerRuntimeEnvironmentPassiveHandlers(
  getUserDataPath: () => string,
  readDesktopConnectorAccount: () => string | null = () => null,
  recordAnswer?: RecordRuntimeEnvironmentAnswer,
  settingsReader?: RemoteServerPolicySettingsReader
): void {
  registerPassiveStatusHandler(getUserDataPath)
  registerPassiveCallHandler(
    getUserDataPath,
    readDesktopConnectorAccount,
    recordAnswer,
    settingsReader
  )
}

function registerPassiveStatusHandler(getUserDataPath: () => string): void {
  ipcMain.handle(
    'runtimeEnvironments:getStatus',
    async (
      event,
      args: { selector: string; timeoutMs?: number; observeOnly?: true; force?: true }
    ): Promise<RuntimeRpcResponse<RuntimeStatus>> => {
      if (isTeammateViewSelector(args.selector)) {
        return answerTeammateViewStatus(args.selector, isHostWindowDocument(event))
      }
      const ended = await sharedHostEndedAnswer(args.selector, 'status.get')
      if (ended && !ended.ok) {
        return ended
      }
      const environment = await resolveEnvironment(getUserDataPath(), args.selector)
      if (isRuntimeEnvironmentManuallyDisconnected(environment.id)) {
        return manuallyDisconnectedResponse(environment)
      }
      const response = await getRuntimeEnvironmentStatus(
        getUserDataPath(),
        environment.id,
        args.timeoutMs,
        { observeOnly: args.observeOnly, force: args.force }
      )
      observeWslOrcadHostResponse(environment.id, 'status.get', response)
      if (isRuntimeEnvironmentManuallyDisconnected(environment.id)) {
        return manuallyDisconnectedResponse(environment)
      }
      if (
        response.ok &&
        response.result.remoteUpdateSupport?.automatic &&
        getActiveTeamCapabilities()?.teamPolicy !== undefined
      ) {
        const { gateStatusResponseWithClientPolicy } =
          await import('../../../updater/releases/remote-server-release-policy')
        return gateStatusResponseWithClientPolicy(response)
      }
      return response
    }
  )
}

function registerPassiveCallHandler(
  getUserDataPath: () => string,
  readDesktopConnectorAccount: () => string | null,
  recordAnswer?: RecordRuntimeEnvironmentAnswer,
  settingsReader?: RemoteServerPolicySettingsReader
): void {
  ipcMain.handle(
    'runtimeEnvironments:call',
    async (event, args: WindowCallArgs): Promise<RuntimeRpcResponse<unknown>> =>
      isTeammateViewSelector(args.selector)
        ? answerTeammateViewCall(args, isHostWindowDocument(event))
        : (relayedWslHostCall(getUserDataPath(), args) ??
          // A shared agent's share answers first, before its host is resolved (an ended one isn't).
          answerSharedHostFirst(args.selector, args.method, args.params, (method, params) =>
            callFromWindow(
              getUserDataPath,
              recordAnswer,
              { ...args, method, params },
              settingsReader,
              readDesktopConnectorAccount
            )
          ))
  )
}
