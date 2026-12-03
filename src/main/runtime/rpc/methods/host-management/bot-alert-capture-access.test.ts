import { expect, test } from 'vitest'
import type { RpcContext } from '../../core'
import { DIAGNOSTICS_METHODS } from './diagnostics'
import { registerBotAlertCaptureHost } from '../../../../diagnostics/bot-alert-capture-host'
import { BotAlertCaptureSession } from '../../../../diagnostics/bot-alert-capture-session'

test('only the authenticated local owner CLI can control or read the Mac capture', async () => {
  const capture = new BotAlertCaptureSession({
    sourceVersion: 'fixture',
    readWindow: () => ({ windowId: 1, webContentsId: 2, isVisible: false, isMinimized: false }),
    sendControl: () => {}
  })
  const unregister = registerBotAlertCaptureHost(async (request) =>
    request.action === 'start'
      ? capture.start(request)
      : request.action === 'read'
        ? capture.read(request.captureId)
        : capture.stop(request.captureId)
  )
  const method = DIAGNOSTICS_METHODS[0]
  const owner = { caller: { kind: 'local-cli' }, callerScope: { kind: 'owner' } } as RpcContext
  const params = method.params!.parse({
    action: 'start',
    hostId: 'runtime:fixture-host',
    botId: 'fixture-bot',
    seconds: 1
  })
  try {
    for (const denied of [
      {},
      { caller: { kind: 'local-cli' } },
      { ...owner, callerScope: { kind: 'runtime-paired', grants: [] } },
      { caller: { kind: 'desktop' } },
      { caller: { kind: 'paired-device', deviceId: 'fixture' } },
      { ...owner, plugin: {} },
      { ...owner, pairedDeviceId: 'fixture' },
      { ...owner, clientKind: 'runtime' }
    ]) {
      await expect(method.handler(params, denied as RpcContext)).rejects.toThrow('local owner CLI')
    }
    expect(capture.control()).toBeNull()
    const started = await method.handler(params, owner)
    expect(started).toMatchObject({
      botId: 'fixture-bot',
      hostId: 'runtime:fixture-host',
      shownCards: 0
    })
    const id = capture.control()!.captureId
    for (const action of ['read', 'stop']) {
      const request = method.params!.parse({ action, captureId: id })
      await expect(
        method.handler(request, {
          caller: { kind: 'paired-device', deviceId: 'fixture' }
        } as RpcContext)
      ).rejects.toThrow('local owner CLI')
    }
    expect(capture.control()?.captureId).toBe(id)
  } finally {
    capture.dispose()
    unregister()
  }
})
