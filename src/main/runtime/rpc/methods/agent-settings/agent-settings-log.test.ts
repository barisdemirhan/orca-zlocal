import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  allowBotGroup,
  flushAgentSettingsLog,
  isBotGroupAllowed,
  listAgentSettingsChanges,
  loadAgentSettingsLog,
  markAgentSettingsUndone,
  recordAgentSettingsChange,
  setAgentSettingsLogFile
} from './agent-settings-log'

let dir = ''
afterEach(async () => {
  setAgentSettingsLogFile(null)
  await rm(dir, { recursive: true, force: true })
})

describe('agent settings log persistence', () => {
  it('brings changes, the undone flag and allowances back after a restart', async () => {
    dir = await mkdtemp(join(tmpdir(), 'orca-agent-settings-log-'))
    const file = join(dir, 'log.json')
    setAgentSettingsLogFile(file)
    const entry = recordAgentSettingsChange({
      key: 'agentHub.dockSize',
      label: 'Dock size',
      actor: { kind: 'bot', botId: 'b1' },
      before: 'large',
      after: 'small',
      via: 'approved'
    })
    allowBotGroup('b1', 'look')
    await markAgentSettingsUndone(entry.id)
    await flushAgentSettingsLog()

    setAgentSettingsLogFile(file)
    await loadAgentSettingsLog()
    expect(await listAgentSettingsChanges()).toMatchObject([{ id: entry.id, undone: true }])
    expect(isBotGroupAllowed('b1', 'look')).toBe(true)
  })
})
