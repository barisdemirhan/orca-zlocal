import type {
  BotAlertCaptureRequest,
  BotAlertCaptureSnapshot
} from '../../shared/diagnostics/bot-alert-capture'

type CaptureHost = (request: BotAlertCaptureRequest) => Promise<BotAlertCaptureSnapshot>
let host: CaptureHost | null = null

export function registerBotAlertCaptureHost(handler: CaptureHost): () => void {
  host = handler
  return () => {
    if (host === handler) {
      host = null
    }
  }
}

export function callBotAlertCaptureHost(
  request: BotAlertCaptureRequest
): Promise<BotAlertCaptureSnapshot> {
  if (!host) {
    throw new Error('Bot alert capture requires the local Mac desktop')
  }
  return host(request)
}
