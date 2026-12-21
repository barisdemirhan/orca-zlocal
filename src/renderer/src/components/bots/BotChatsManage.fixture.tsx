import { defineFixture } from '../../component-fixtures/component-fixture'
import { BotPanelFrame } from '../../component-fixtures/BotPanelFrame'
import {
  botPanelPage,
  fixtureChat,
  fixtureCos,
  stubBotPanel
} from '../../component-fixtures/fixture-bot-panel'
import { ConfirmationDialogProvider } from '../dismiss/confirmation/confirmation-dialog'
import type { BotActivity } from '../../../../shared/bots/bot-activity-model'

const now = Date.now()
const min = 60_000
const day = 24 * 60 * min
const bot = { ...fixtureCos, name: 'Bot builder' }
const chat = fixtureChat
const chatsTab = {
  ...botPanelPage(true, 'working'),
  rightSidebarTab: 'bot-chats' as const
}

const CHATS = [
  chat('home', 'Home Chat', { origin: 'home', tab: true, lastActiveAt: now - 4 * min }),
  chat('release', 'Release checklist', {
    pinnedAt: now - day,
    lastActiveAt: now - 3 * day,
    tags: ['release']
  }),
  chat('relay', 'Relay reconnect flake', { lastActiveAt: now - 12 * min, tags: ['bug'] }),
  chat('docs', 'Docs for paired bots', { lastActiveAt: now - 2 * 60 * min, tags: ['docs'] }),
  chat('triage', 'Morning triage', { lastActiveAt: now - 5 * 60 * min }),
  chat('old1', 'Slack reply fix', {
    archivedAt: now - 2 * day,
    lastActiveAt: now - 9 * day,
    tags: ['bug']
  }),
  chat('old2', 'Linear sync spike', { archivedAt: now - 4 * day, lastActiveAt: now - 20 * day })
]

const ACTIVITY: BotActivity = {
  workers: [],
  inProgress: [],
  completed: [],
  automations: [],
  waits: [],
  upNext: { state: { running: false, seenAt: 1 }, items: [] }
}

const wait = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 300))
const click = (frame: HTMLElement, text: string): void => {
  ;[...frame.querySelectorAll('button')]
    .find((entry) => entry.textContent?.trim().startsWith(text))
    ?.click()
}

const base = {
  width: 350,
  store: chatsTab,
  setup: stubBotPanel(ACTIVITY, bot, CHATS),
  render: () => (
    <ConfirmationDialogProvider>
      <BotPanelFrame />
    </ConfirmationDialogProvider>
  )
}

/** A pinned chat first, tags as filters, two archived chats folded away. */
export const managed = defineFixture(base)

export const archivedOpen = defineFixture({
  ...base,
  interact: async (frame) => {
    await wait()
    // The section header reads "Archived · 2" in whatever language the page is in.
    ;[...frame.querySelectorAll('button')]
      .find((entry) => /·\s*\d+$/.test(entry.textContent?.trim() ?? ''))
      ?.click()
  }
})

export const tagFiltered = defineFixture({
  ...base,
  interact: async (frame) => {
    await wait()
    click(frame, '#bug')
  }
})

export const rowMenu = defineFixture({
  ...base,
  interact: async (frame) => {
    await wait()
    let row = [...frame.querySelectorAll<HTMLElement>('span')].find(
      (entry) => entry.textContent === 'Relay reconnect flake'
    )?.parentElement
    while (row && !row.querySelector('[data-chat-menu] button')) {
      row = row.parentElement
    }
    const more = row?.querySelector<HTMLButtonElement>('[data-chat-menu] button')
    more?.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' })
    )
    await wait()
  }
})
