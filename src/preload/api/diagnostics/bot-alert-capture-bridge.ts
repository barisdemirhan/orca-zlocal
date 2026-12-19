import { ipcRenderer } from 'electron'
import type {
  BotAlertCaptureApi,
  BotAlertCaptureControl
} from '../../../shared/diagnostics/bot-alert-capture'

export const botAlertCaptureApi: BotAlertCaptureApi = {
  getControl: () => ipcRenderer.invoke('diagnostics:botAlerts:control'),
  onControl: (listener) => {
    const receive = (_event: Electron.IpcRendererEvent, control: BotAlertCaptureControl): void =>
      listener(control)
    ipcRenderer.on('diagnostics:botAlerts:control', receive)
    return () => ipcRenderer.removeListener('diagnostics:botAlerts:control', receive)
  },
  sendEvent: (packet) => ipcRenderer.send('diagnostics:botAlerts:record', packet),
  acknowledge: (ack) => ipcRenderer.send('diagnostics:botAlerts:ack', ack)
}
