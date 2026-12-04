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

function CaptureJourney({
  held = true,
  opening = false
}: { held?: boolean; opening?: boolean } = {}): React.JSX.Element {
  useBotAlertCaptureBridge()
  return <Journey held={held} opening={opening} />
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

function nativeFixture(render: () => React.JSX.Element) {
  return defineFixture({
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
    render
  })
}
export const nativeChannel = nativeFixture(() => <CaptureJourney />)
export const visibilityVisible = nativeFixture(() => <CaptureJourney />)
export const visibilityCovered = nativeFixture(() => (
  <div className="relative">
    <CaptureJourney />
    <div className="absolute inset-0 z-10 bg-background" />
  </div>
))
export const visibilityHidden = nativeFixture(() => (
  <div className="invisible">
    <CaptureJourney />
  </div>
))
export const visibilityOutside = nativeFixture(() => (
  <div className="fixed top-[110vh]">
    <CaptureJourney />
  </div>
))
export const visibilityOpening = nativeFixture(() => <CaptureJourney opening />)
export const visibilityTimer = nativeFixture(() => <CaptureJourney held={false} />)
