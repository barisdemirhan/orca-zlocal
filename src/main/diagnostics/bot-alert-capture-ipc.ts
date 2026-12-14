import {
  app,
  ipcMain,
  type BrowserWindow,
  type IpcMainEvent,
  type IpcMainInvokeEvent
} from 'electron'
import { isFullTrustUIRenderer } from '../ipc/ui'
import { resolveEnvironment } from '../../shared/remote-runtime/host-store/runtime-environment-store'
import { parseRoutableExecutionHostId } from '../../shared/execution-host/execution-host'
import { registerBotAlertCaptureHost } from './bot-alert-capture-host'
import { BotAlertCaptureSession } from './bot-alert-capture-session'

let disposeCurrent: (() => void) | null = null

export function registerBotAlertCapture(mainWindow: BrowserWindow): void {
  if (process.platform !== 'darwin') {
    return
  }
  disposeCurrent?.()
  let live = true
  const capture = new BotAlertCaptureSession({
    sourceVersion: app.getVersion(),
    readWindow: () =>
      mainWindow.isDestroyed()
        ? null
        : {
            windowId: mainWindow.id,
            webContentsId: mainWindow.webContents.id,
            isVisible: mainWindow.isVisible(),
            isMinimized: mainWindow.isMinimized()
          },
    sendControl: (control) => {
      try {
        if (!mainWindow.webContents.isDestroyed()) {
          mainWindow.webContents.send('diagnostics:botAlerts:control', control)
        }
      } catch {
        /* Missing ACKs remain visible in the capture status. */
      }
    }
  })
  const trusted = (event: IpcMainEvent | IpcMainInvokeEvent): boolean =>
    event.sender === mainWindow.webContents &&
    event.senderFrame === event.sender.mainFrame &&
    isFullTrustUIRenderer(event.sender)
  const record = (event: IpcMainEvent, input: unknown): void => {
    if (trusted(event)) {
      capture.receive(input)
    }
  }
  const acknowledge = (event: IpcMainEvent, input: unknown): void => {
    if (trusted(event)) {
      capture.acknowledge(input)
    }
  }
  ipcMain.handle('diagnostics:botAlerts:control', (event) =>
    trusted(event) ? capture.control() : null
  )
  ipcMain.on('diagnostics:botAlerts:record', record)
  ipcMain.on('diagnostics:botAlerts:ack', acknowledge)
  const unregister = registerBotAlertCaptureHost(async (request) => {
    if (request.action === 'start') {
      const host = parseRoutableExecutionHostId(request.hostId)
      if (host?.kind !== 'runtime') {
        throw new Error('Select one saved paired runtime host')
      }
      const environment = await resolveEnvironment(app.getPath('userData'), host.environmentId)
      if (!live) {
        throw new Error('The Mac main window changed; start a new capture')
      }
      if (environment.id !== host.environmentId) {
        throw new Error('Use the exact saved environment id')
      }
      return capture.start(request)
    }
    return request.action === 'read'
      ? capture.read(request.captureId)
      : capture.stop(request.captureId)
  })
  const nativeChanged = (): void => capture.nativeChanged()
  mainWindow.on('show', nativeChanged)
  mainWindow.on('hide', nativeChanged)
  mainWindow.on('minimize', nativeChanged)
  mainWindow.on('restore', nativeChanged)
  const dispose = (): void => {
    if (disposeCurrent !== dispose) {
      return
    }
    disposeCurrent = null
    live = false
    capture.dispose()
    unregister()
    ipcMain.removeHandler('diagnostics:botAlerts:control')
    ipcMain.removeListener('diagnostics:botAlerts:record', record)
    ipcMain.removeListener('diagnostics:botAlerts:ack', acknowledge)
    mainWindow.removeListener('show', nativeChanged)
    mainWindow.removeListener('hide', nativeChanged)
    mainWindow.removeListener('minimize', nativeChanged)
    mainWindow.removeListener('restore', nativeChanged)
    mainWindow.removeListener('closed', dispose)
  }
  disposeCurrent = dispose
  mainWindow.once('closed', dispose)
}
