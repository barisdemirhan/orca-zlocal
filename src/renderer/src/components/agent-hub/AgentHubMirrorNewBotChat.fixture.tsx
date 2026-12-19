import { defineFixture } from '../../component-fixtures/component-fixture'
import { botPanelPage, fixtureCos, stubBotPanel } from '../../component-fixtures/fixture-bot-panel'
import { ConfirmationDialogProvider } from '../dismiss/confirmation/confirmation-dialog'
import type { BotActivity } from '../../../../shared/bots/bot-activity-model'
import { AgentHubMirrorNewBotChat } from './AgentHubMirrorNewBotChat'

const ACTIVITY: BotActivity = {
  workers: [],
  inProgress: [],
  completed: [],
  automations: [],
  waits: [],
  upNext: { state: { running: false, seenAt: 1 }, items: [] }
}

/** A bot mirror's + picker offers new chats of that bot, not a bare agent. */
export const menuOpen = defineFixture({
  width: 320,
  store: botPanelPage(false, null),
  setup: stubBotPanel(ACTIVITY, fixtureCos),
  render: () => (
    <ConfirmationDialogProvider>
      <div className="h-72 p-3">
        <AgentHubMirrorNewBotChat
          bot={fixtureCos}
          workspaceId={fixtureCos.folderWorkspaceId}
          pending={false}
          onStartChat={() => undefined}
        />
      </div>
    </ConfirmationDialogProvider>
  ),
  interact: async (frame) => {
    await new Promise((resolve) => setTimeout(resolve, 200))
    frame
      .querySelector('button')
      ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
    await new Promise((resolve) => setTimeout(resolve, 400))
    document.querySelector('vite-error-overlay')?.remove()
  }
})
