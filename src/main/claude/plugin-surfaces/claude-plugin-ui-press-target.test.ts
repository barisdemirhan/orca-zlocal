import { describe, expect, it } from 'vitest'
import type { AgentSessionPluginNode } from '../../../shared/agent-session/plugin-surfaces/agent-session-plugin-surface-wire'
import {
  findPluginPressTarget,
  retargetPluginPress,
  sendPluginPress
} from './claude-plugin-ui-press-target'

const button = (label: string, handle: number): AgentSessionPluginNode => ({
  type: 'Button',
  children: [label],
  press: { plugin: 'ambient', handle }
})
const band = (...children: AgentSessionPluginNode[]): AgentSessionPluginNode => ({
  type: 'Box',
  children
})
const press = {
  component: 'AbovePrompt',
  instanceId: 'above-prompt',
  plugin: 'ambient',
  handle: 2
} as const
const site = { surface: 'desktop', clientId: 'orca', render: { component: 'AbovePrompt' } }

describe('plugin press retargeting', () => {
  it('presses the same element again with the handle a redraw gave it', async () => {
    const target = findPluginPressTarget(
      [band(button('Learn more', 1), button('Dismiss', 2))],
      'ambient',
      2
    )
    const sent: Record<string, unknown>[] = []
    const reply = await sendPluginPress(
      async (body) => {
        sent.push(body)
        if (body.subtype === 'ui_render') {
          return { tree: band(button('Learn more', 7), button('Dismiss', 8)) }
        }
        return { handled: body.handle === 8 }
      },
      press,
      site,
      target
    )
    expect(sent.map((body) => [body.subtype, body.handle])).toEqual([
      ['ui_press', 2],
      ['ui_render', undefined],
      ['ui_press', 8]
    ])
    expect(reply).toEqual({ handled: true })
  })

  it('never picks an element it cannot tell apart', () => {
    const target = findPluginPressTarget(
      [band(button('Dismiss', 1), button('Dismiss', 2))],
      'ambient',
      2
    )
    expect(target).not.toBeNull()
    expect(retargetPluginPress(band(button('Learn more', 9)), target!)).toBeNull()
    expect(
      retargetPluginPress(band(button('Dismiss', 5), button('x', 6), button('Dismiss', 7)), target!)
    ).toBeNull()
    expect(retargetPluginPress(band(button('Dismiss', 5), button('Dismiss', 7)), target!)).toBe(7)
  })
})
