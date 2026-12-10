import type * as MirrorSource from './agent-hub-mirror-source'
/** @vitest-environment happy-dom */
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useAppStore } from '@/store'
import { makeTabWithIds, makeWorktree } from './agent-hub-activity-test-fixtures'
import { popOutAgentHubTab } from './agent-hub-tab-popout'
import { readAgentHubMirrors, resetAgentHubMirrorsForTest } from './agent-hub-mirror-store'
import type { AgentHubPaneTarget } from './agent-hub-pane-target'
import type { Tab, TabGroup } from '../../../../shared/workspace-layout/tab-groups/tab-types'

vi.mock('@/store', async () => {
  const { create } = await import('zustand')
  const groupsByWorktree: Record<string, TabGroup[]> = {}
  const unifiedTabsByWorktree: Record<string, Tab[]> = {}
  const useAppStore = create(() => ({
    settings: { experimentalAgentHub: true },
    activeView: 'terminal',
    activeWorktreeId: 'wt-1',
    activeTabId: 'source',
    activeTabType: 'terminal',
    groupsByWorktree,
    unifiedTabsByWorktree,
    activateTab: vi.fn((id: string) =>
      useAppStore.setState((s) => ({
        groupsByWorktree: {
          'wt-1': s.groupsByWorktree['wt-1'].map((g) => ({ ...g, activeTabId: id }))
        }
      }))
    ),
    focusGroup: vi.fn()
  }))
  return { useAppStore }
})

const target: AgentHubPaneTarget = {
  worktree: makeWorktree(),
  tab: makeTabWithIds('source', 'wt-1'),
  repo: null,
  paneKey: null,
  title: 'Terminal',
  agentType: null
}
function fixture(order = ['source']): void {
  useAppStore.setState({
    settings: { ...useAppStore.getState().settings!, experimentalAgentHub: true },
    groupsByWorktree: {
      'wt-1': [{ id: 'group', worktreeId: 'wt-1', activeTabId: 'source', tabOrder: order }]
    },
    unifiedTabsByWorktree: {
      'wt-1': order.map((id): Tab => ({
        id,
        entityId: id,
        worktreeId: 'wt-1',
        label: id,
        customLabel: null,
        color: null,
        createdAt: 0,
        groupId: 'group',
        contentType: 'terminal',
        isPinned: false,
        isPreview: false,
        sortOrder: 0,
        lastFocusedAt: 0
      }))
    }
  })
}
beforeEach(() => {
  fixture()
  vi.clearAllMocks()
})
afterEach(() => {
  cleanup()
  resetAgentHubMirrorsForTest()
})

it.each([
  ['left', 'source', 'right'],
  ['left', 'source']
])('activates right then left in the same group (%s)', (...order) => {
  fixture(order)
  popOutAgentHubTab(target)
  expect(useAppStore.getState().activateTab).toHaveBeenCalledWith(
    order.includes('right') ? 'right' : 'left',
    { worktreeId: 'wt-1' }
  )
  expect(useAppStore.getState().focusGroup).toHaveBeenCalledWith('wt-1', 'group')
  expect(readAgentHubMirrors().windows).toHaveLength(1)
  expect(useAppStore.getState().activeWorktreeId).toBe('wt-1')
})

it('raises an existing mirror without changing the active tab', () => {
  fixture(['source', 'other'])
  popOutAgentHubTab(target)
  vi.clearAllMocks()
  popOutAgentHubTab(target)
  expect(readAgentHubMirrors().windows).toHaveLength(1)
  expect(useAppStore.getState().activateTab).not.toHaveBeenCalled()
})

vi.mock('./agent-hub-mirror-source', async (original) => ({
  ...(await original<typeof MirrorSource>()),
  resolveAgentHubMirrorTarget: (
    target: Parameters<typeof MirrorSource.resolveAgentHubMirrorTarget>[0]
  ) => target
}))
