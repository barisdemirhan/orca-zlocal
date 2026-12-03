import { defineFixture } from '../../component-fixtures/component-fixture'
import { createGlobalSettingsFixture } from '../../../../shared/settings/global-settings-test-fixture'
import type {
  BotAlertCaptureApi,
  BotAlertCaptureControl
} from '../../../../shared/diagnostics/bot-alert-capture'
import { Journey } from './agent-hub-bot-observation-test-fixtures'
import { clearAgentHubAlerts } from './agent-hub-alert-queue'
import { useBotAlertCaptureBridge } from './bot-alert-capture-bridge'

function CaptureJourney(): React.JSX.Element {
  useBotAlertCaptureBridge()
  return <Journey />
}

export const nativeChannel = defineFixture({
  width: 500,
  store: { settings: createGlobalSettingsFixture({ agentHubBotAlertSound: false }) },
  setup: () => {
    clearAgentHubAlerts()
    const transport = Reflect.get(window, '__fixtureBotAlertTransport') as
      | {
          getControl: BotAlertCaptureApi['getControl']
          record: BotAlertCaptureApi['sendEvent']
          ack: BotAlertCaptureApi['acknowledge']
        }
      | undefined
    if (!transport) {
      throw new Error('Native capture fixture needs the content-free test transport')
    }
    Reflect.set(window.api, 'botAlertCapture', {
      getControl: () => transport.getControl(),
      sendEvent: (packet: unknown) => transport.record(packet),
      acknowledge: (ack: Parameters<BotAlertCaptureApi['acknowledge']>[0]) => transport.ack(ack),
      onControl: (listener: (control: BotAlertCaptureControl) => void) => {
        Reflect.set(window, '__fixtureBotAlertControl', listener)
        return () => Reflect.deleteProperty(window, '__fixtureBotAlertControl')
      }
    } satisfies BotAlertCaptureApi)
  },
  render: () => <CaptureJourney />
})
