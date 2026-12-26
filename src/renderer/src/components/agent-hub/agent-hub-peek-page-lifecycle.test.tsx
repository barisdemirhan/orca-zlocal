// @vitest-environment happy-dom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppStore } from '@/store'
import {
  beginPendingTab,
  _resetPendingTabsForTests
} from '@/runtime/workspace-layout/intents/layout-owner-pending-tabs'
import { AGENT_HUB_PEEK_WORKTREE_ID } from '../../../../shared/agent-hub-peek-workspace'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AgentHubPeek } from './AgentHubPeek'
import { AgentHubPeekBrowser } from './AgentHubPeekBrowser'
import {
  activateAgentHubPeekTab,
  closeAgentHubPeek,
  openAgentHubPeek,
  openAgentHubPeekTab,
  readAgentHubPeek,
  readAgentHubPeekTabs,
  type AgentHubPeekItem
} from './agent-hub-peek-store'
import { closeAgentHubPeekTabFromShortcut } from './agent-hub-peek-tab-actions'

type Open = {
  worktreeId: string
  browserTab: { id: string }
  drawHere: () => void
}
const main = vi.hoisted(() => ({ answers: [] as ((drawn: boolean) => void)[] }))

// Main answers an open later, as the layout owner does; each test decides when and how.
vi.mock('@/store/slices/browser/tabs/browser-tab-open-through-layout-owner', () => ({
  openBrowserTabThroughLayoutOwner: (_get: unknown, open: Open) => {
    const id = open.browserTab.id
    const settle = beginPendingTab(id, open.worktreeId, id, { kind: 'open' })
    main.answers.push((drawn) => {
      if (drawn) {
        open.drawHere()
      }
      settle(drawn ? id : null)
    })
    return true
  }
}))
vi.mock(
  '@/store/slices/browser/tabs/browser-tab-close-through-layout-owner',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    closeBrowserTabThroughLayoutOwner: () => false
  })
)
vi.mock('@/lib/browser/navigation/http-link-routing', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  resolveLocalhostHttpLinkDisplayUrl: vi.fn(async () => null)
}))
vi.mock('../browser-pane/assemble-chrome/browser-workspace-pane', () => ({
  default: ({ browserTab }: { browserTab: { url: string } }) => (
    <output data-testid="page">{browserTab.url}</output>
  )
}))
vi.mock('../browser-pane/assemble-chrome/DeferredBrowserContent', () => ({
  DeferredBrowserContent: ({ children }: { children: React.ReactNode }) => children
}))

const onUnavailable = vi.fn()
const peek = (url: string): React.JSX.Element => (
  <AgentHubPeekBrowser
    peekTabId="peek-tab-test"
    active
    url={url}
    hostId="local"
    onUnavailable={onUnavailable}
  />
)
const openInWorkspace = vi.fn()
const item = (url: string): AgentHubPeekItem => ({
  content: { kind: 'web', url, hostId: 'local' },
  worktreeId: 'repo1::/workspace',
  title: url,
  location: url,
  mirrorKey: null,
  openInWorkspace,
  openExternally: null
})
const shownUrls = (): (string | null)[] =>
  screen.getAllByTestId('page').map((page) => page.textContent)
const peekLocations = (): string[] =>
  readAgentHubPeekTabs().map((tab) => tab.history[tab.index]!.location)
const peekTabs = () => useAppStore.getState().browserTabsByWorktree[AGENT_HUB_PEEK_WORKTREE_ID]
const answer = async (index: number, drawn = true): Promise<void> => {
  await waitFor(() => expect(main.answers.length).toBeGreaterThan(index))
  await act(async () => main.answers[index]!(drawn))
}

beforeEach(() => {
  main.answers.length = 0
  vi.clearAllMocks()
  Object.defineProperty(window, 'api', {
    configurable: true,
    value: { browser: { unregisterGuest: vi.fn(async () => {}) } }
  })
})
afterEach(() => {
  act(() => closeAgentHubPeek())
  cleanup()
  _resetPendingTabsForTests()
})

describe('a Peek page main opens later', () => {
  it('drops a page left before main drew it, without showing it as a new one', async () => {
    const view = render(peek('https://a.example/'))
    await waitFor(() => expect(main.answers).toHaveLength(1))
    view.rerender(peek('https://b.example/'))
    await waitFor(() => expect(main.answers).toHaveLength(2))
    await answer(0)
    await answer(1)
    expect(screen.getByTestId('page').textContent).toBe('https://b.example/')
    expect(peekTabs()).toHaveLength(1)
  })

  it('closes a page drawn after Peek itself closed', async () => {
    const view = render(peek('https://a.example/'))
    await waitFor(() => expect(main.answers).toHaveLength(1))
    view.unmount()
    await answer(0)
    expect(peekTabs() ?? []).toHaveLength(0)
  })

  it('falls back when main refuses the page', async () => {
    render(peek('https://a.example/'))
    await answer(0, false)
    expect(onUnavailable).toHaveBeenCalledTimes(1)
  })

  it('opens the page again when a cleanup drops it, then falls back', async () => {
    render(peek('https://a.example/'))
    await answer(0)
    const purge = (): void =>
      useAppStore.getState().purgeWorktreeTerminalState([AGENT_HUB_PEEK_WORKTREE_ID])
    await act(async () => purge())
    await answer(1)
    expect(screen.getByTestId('page').textContent).toBe('https://a.example/')
    await act(async () => purge())
    expect(onUnavailable).toHaveBeenCalledTimes(1)
  })
})

describe('Peek tabs', () => {
  const openTwo = async (): Promise<void> => {
    render(
      <TooltipProvider>
        <AgentHubPeek />
      </TooltipProvider>
    )
    act(() => openAgentHubPeek(item('https://a.example/')))
    await answer(0)
    act(() => openAgentHubPeekTab(item('https://b.example/')))
    await answer(1)
  }

  it('keeps every page loaded while switching', async () => {
    await openTwo()
    const [first] = readAgentHubPeekTabs()
    const ids = peekTabs()!.map((tab) => tab.id)
    act(() => activateAgentHubPeekTab(first!.id))
    expect(shownUrls()).toEqual(['https://a.example/', 'https://b.example/'])
    expect(peekTabs()!.map((tab) => tab.id)).toEqual(ids)
    expect(main.answers).toHaveLength(2)
  })

  it('closes only the refused tab', async () => {
    await openTwo()
    act(() => openAgentHubPeekTab(item('https://refused.example/')))
    await answer(2, false)
    expect(peekLocations()).toEqual(['https://a.example/', 'https://b.example/'])
    expect(openInWorkspace).toHaveBeenCalledTimes(1)
  })

  it('shows a tab a page opened once, beside the page', async () => {
    await openTwo()
    act(() => {
      useAppStore
        .getState()
        .createBrowserTab(AGENT_HUB_PEEK_WORKTREE_ID, 'https://popup.example/', { activate: false })
    })
    await answer(2)
    // A late frame draws the page once more after Peek took it over.
    await answer(2)
    await answer(3)
    expect(peekLocations()).toEqual([
      'https://a.example/',
      'https://b.example/',
      'https://popup.example/'
    ])
    expect(peekTabs()).toHaveLength(3)
  })

  it('closes the page a close chord came from, and Peek with the last one', async () => {
    await openTwo()
    const pageOf = (index: number): string => {
      const tab = peekTabs()![index]!
      return useAppStore.getState().browserPagesByWorkspace[tab.id]![0]!.id
    }
    act(() => void expect(closeAgentHubPeekTabFromShortcut(pageOf(1))).toBe(true))
    expect(shownUrls()).toEqual(['https://a.example/'])
    // Not taken for a cleanup, which would open the page again.
    expect(main.answers).toHaveLength(2)
    act(() => void expect(closeAgentHubPeekTabFromShortcut(pageOf(0))).toBe(true))
    expect(readAgentHubPeek()).toBeNull()
    expect(peekTabs() ?? []).toHaveLength(0)
  })
})
