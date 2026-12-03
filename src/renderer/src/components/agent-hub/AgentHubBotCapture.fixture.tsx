import { defineFixture } from '../../component-fixtures/component-fixture'
import { createGlobalSettingsFixture } from '../../../../shared/settings/global-settings-test-fixture'
import type {
  BotAlertCaptureApi,
  BotAlertCaptureControl
} from '../../../../shared/diagnostics/bot-alert-capture'
import { Journey } from './agent-hub-bot-observation-test-fixtures'
import { clearAgentHubAlerts } from './agent-hub-alert-queue'
import { useBotAlertCaptureBridge } from './bot-alert-capture-bridge'

type BotAlertFixtureTransport = {
  getControl: BotAlertCaptureApi['getControl']
  record: BotAlertCaptureApi['sendEvent']
  ack: BotAlertCaptureApi['acknowledge']
}

declare global {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- Window augmentation requires an interface.
  interface Window {
    __fixtureBotAlertTransport?: BotAlertFixtureTransport
    __fixtureBotAlertControl?: (control: BotAlertCaptureControl) => void
  }
}

function CaptureJourney(): React.JSX.Element {
  useBotAlertCaptureBridge()
  return <Journey />
}

function unsupportedChannel(kind: 'missing' | 'incomplete') {
  return defineFixture({
    width: 500,
    store: { settings: createGlobalSettingsFixture({ agentHubBotAlertSound: false }) },
    setup: () => {
      clearAgentHubAlerts()
      sessionStorage.removeItem('orca.botAlertObservation')
      sessionStorage.removeItem('orca.botAlertObservationTarget')
      if (kind === 'missing') {
        delete window.api.botAlertCapture
      } else {
        Object.defineProperty(window.api, 'botAlertCapture', {
          configurable: true,
          writable: true,
          value: {}
        })
      }
    },
    render: () => <CaptureJourney />
  })
}

export const missingBridge = unsupportedChannel('missing')
export const incompleteBridge = unsupportedChannel('incomplete')

export const nativeChannel = defineFixture({
  width: 500,
  store: { settings: createGlobalSettingsFixture({ agentHubBotAlertSound: false }) },
  setup: () => {
    clearAgentHubAlerts()
    const transport = window.__fixtureBotAlertTransport
    if (!transport) {
      throw new Error('Native capture fixture needs the content-free test transport')
    }
    window.api.botAlertCapture = {
      getControl: () => transport.getControl(),
      sendEvent: (packet: unknown) => transport.record(packet),
      acknowledge: (ack: Parameters<BotAlertCaptureApi['acknowledge']>[0]) => transport.ack(ack),
      onControl: (listener: (control: BotAlertCaptureControl) => void) => {
        window.__fixtureBotAlertControl = listener
        return () => {
          delete window.__fixtureBotAlertControl
        }
      }
    } satisfies BotAlertCaptureApi
  },
  render: () => <CaptureJourney />
})
