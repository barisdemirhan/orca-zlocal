/** @vitest-environment happy-dom */
import { describe, expect, it, vi } from 'vitest'
const control = vi.hoisted(() => ({ canvas: false }))
vi.mock('./agent-hub-canvas-store', () => ({ isAgentHubCanvasOpen: () => control.canvas }))
vi.mock('@/store', () => ({
  useAppStore: {
    getState: () => ({
      sidebarOpen: true,
      sidebarWidth: 200,
      rightSidebarOpen: true,
      rightSidebarWidth: 250,
      statusBarVisible: true,
      settings: { agentHubCanvas: true }
    })
  }
}))
import { agentHubWorkArea } from './agent-hub-floating-arrangement'
import { useAgentHubCanvasBounds } from './agent-hub-canvas-bounds'

describe('floating mirrors with the canvas enabled', () => {
  it('places mirrors between the rendered canvas edges while a sidebar resize is uncommitted', () => {
    control.canvas = false
    expect(agentHubWorkArea().width).toBe(window.innerWidth - 450)
    control.canvas = true
    useAgentHubCanvasBounds.setState({ left: 328, right: 914, top: 0, bottom: 800 }, true)
    try {
      expect(agentHubWorkArea()).toMatchObject({ left: 328, width: 586 })
    } finally {
      useAgentHubCanvasBounds.setState(null, true)
      control.canvas = false
    }
  })
})
