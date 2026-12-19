import { describe, expect, it, vi } from 'vitest'
import { makeTestBot } from '../../../shared/bots/bot.test-fixture'
import { botsWithOrbRole } from '../../bots/bot-orb-role'
import { chooseAgentHubOrbBot } from './agent-hub-orb-bot-choice'

describe('making a bot the Orb', () => {
  it('moves the role so exactly one local bot holds it, and never touches other hosts', () => {
    const bots = [
      makeTestBot({ id: 'a', role: 'orb' }),
      makeTestBot({ id: 'b' }),
      makeTestBot({ id: 'remote', hostId: 'other' as never, role: 'orb' })
    ]
    const changed = botsWithOrbRole(bots, 'b', 5)
    expect(changed.map((bot) => [bot.id, bot.role])).toEqual([
      ['a', undefined],
      ['b', 'orb']
    ])
    expect(() => botsWithOrbRole(bots, 'remote', 5)).toThrow('bot_not_found')
  })

  it('refuses agent callers and lets the desktop through', async () => {
    const setOrb = vi.fn(async () => makeTestBot({ role: 'orb' }))
    await expect(
      chooseAgentHubOrbBot({ setOrb }, { kind: 'local-cli' } as never, 'a')
    ).rejects.toThrow()
    await expect(chooseAgentHubOrbBot({ setOrb }, undefined, 'a')).rejects.toThrow()
    expect(setOrb).not.toHaveBeenCalled()
    await chooseAgentHubOrbBot({ setOrb }, { kind: 'desktop' } as never, 'a')
    expect(setOrb).toHaveBeenCalledWith('a')
  })
})
