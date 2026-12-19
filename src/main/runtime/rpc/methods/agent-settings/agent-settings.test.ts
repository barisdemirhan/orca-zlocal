import { describe, expect, it } from 'vitest'
import { AGENT_SETTINGS_METHODS } from './agent-settings'

const setMethod = AGENT_SETTINGS_METHODS.find((method) => method.name === 'agentSettings.set')!

function run(caller: { kind: 'local-cli' } | { kind: 'desktop' }, key: string, access?: unknown) {
  const writes: unknown[] = []
  const runtime = {
    readGlobalSettings: () => ({ agentSettingsAccess: access }),
    writeGlobalSettings: (updates: unknown) => writes.push(updates),
    getClientSettings: () => ({}),
    lookAround: { botOfLook: () => null, botOfTidyUp: () => null },
    bots: { list: () => [], get: () => undefined, enabled: () => false }
  }
  const context = { runtime, caller, clientKind: undefined }
  const params = { changes: [{ key, value: 'small' }] }
  return Promise.resolve(
    // The handler reads only the fields above.
    setMethod.handler(params as never, context as never)
  ).then((result) => ({ result, writes }))
}

describe('agentSettings.set refusals', () => {
  it('refuses a locked key without writing', async () => {
    const { result, writes } = await run({ kind: 'local-cli' }, 'agents.defaultArgs')
    expect(result.results[0]).toMatchObject({ status: 'refused' })
    expect(result.results[0].reason).toContain('from the Orca desktop app')
    expect(writes).toEqual([])
  })

  it('refuses a group the user turned off for agents', async () => {
    const access = { groups: { look: { agent: 'off' } } }
    const { result, writes } = await run({ kind: 'local-cli' }, 'agentHub.dockSize', access)
    expect(result.results[0].status).toBe('refused')
    expect(writes).toEqual([])
  })

  it('applies a free group for an agent', async () => {
    const { result, writes } = await run({ kind: 'local-cli' }, 'agentHub.dockSize')
    expect(result.results[0].status).toBe('applied')
    expect(writes).toEqual([{ agentHubDockSize: 'small' }])
  })
})
