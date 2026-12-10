import type { Bot } from '../../../../../shared/bot-types'
import type {
  AgentSettingEntry,
  AgentSettingsLogResult
} from '../../../../../shared/agent-settings-access/agent-settings-access'
import {
  AGENT_SETTINGS_LOCKED,
  parseAgentSettingValue
} from '../../../../../shared/agent-settings-access/agent-settings-keys'
import { AGENT_SETTINGS_REGISTRY } from '../../../../../shared/agent-settings-access/agent-settings-registry'
import type {
  AgentSettingChangeOutcome,
  AgentSettingListItem,
  AgentSettingsGetResult,
  AgentSettingsListResult,
  AgentSettingsSetResult
} from '../../../../../shared/agent-settings-access/agent-settings-results'
import { isTuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent-config'
import {
  AgentSettingsGet,
  AgentSettingsList,
  AgentSettingsRevokeAllowance,
  AgentSettingsSet,
  AgentSettingsUndo
} from '../../../../../shared/rpc-contract/agent-settings-params'
import { InvalidArgumentError, defineMethod, type RpcContext } from '../../core'
import { askForApproval, applyChange, type PlannedChange } from './agent-settings-apply'
import {
  findAgentSettingsChange,
  listAgentSettingsChanges,
  listBotGroupAllowances,
  loadAgentSettingsLog,
  markAgentSettingsUndone,
  revokeBotGroupAllowance
} from './agent-settings-log'
import {
  levelFor,
  resolveSettingsCaller,
  settingEntryOrRefusal,
  type SettingsCaller
} from './agent-settings-policy'
import { readSettingValue, writeSettingValue } from './agent-settings-store'

function acceptsText(entry: AgentSettingEntry): string {
  const kind = entry.value
  switch (kind.type) {
    case 'boolean':
      return 'true|false'
    case 'enum':
      return kind.choices.join('|')
    case 'int':
      return `${kind.min}-${kind.max}`
    case 'string':
      return 'text'
    case 'tui-agent':
      return 'agent id|blank|none'
  }
}

/** The bot a bot.* key is about: the caller's own, or the one an agent names. */
function targetBot(
  context: RpcContext,
  caller: SettingsCaller,
  botId: string | undefined
): { bot: Bot | null } | { reason: string } {
  if (caller.kind === 'bot') {
    return botId && botId !== caller.bot.id
      ? { reason: 'A bot can change only itself.' }
      : { bot: caller.bot }
  }
  if (!botId) {
    return { bot: null }
  }
  const bot = context.runtime.bots
    .list()
    .find((entry) => entry.id === botId || entry.name === botId)
  return bot ? { bot } : { reason: `No bot named ${botId}.` }
}

function listItem(
  context: RpcContext,
  caller: SettingsCaller,
  entry: AgentSettingEntry,
  bot: Bot | null
): AgentSettingListItem {
  const value = readSettingValue(context, entry, bot)
  return {
    key: entry.key,
    group: entry.group,
    label: entry.label,
    ...(value === undefined ? {} : { value }),
    level: levelFor(context.runtime, caller, entry.group),
    accepts: acceptsText(entry)
  }
}

const botOfParams = (context: RpcContext, caller: SettingsCaller, botId?: string): Bot | null => {
  const found = targetBot(context, caller, botId)
  if ('reason' in found) {
    throw new InvalidArgumentError(found.reason)
  }
  return found.bot
}

async function setSettings(
  params: ReturnType<typeof AgentSettingsSet.parse>,
  context: RpcContext
): Promise<AgentSettingsSetResult> {
  const caller = resolveSettingsCaller(context)
  // Saved grants must be in before the first level check, or a restart would ask again.
  await loadAgentSettingsLog()
  const refuseAll = (reason: string): AgentSettingsSetResult => ({
    results: params.changes.map(({ key }) => ({ key, status: 'refused', reason }))
  })
  if (caller.kind === 'person') {
    return refuseAll('Change it in Settings.')
  }
  if (caller.kind === 'other') {
    return refuseAll(caller.reason)
  }
  const results = new Map<number, AgentSettingChangeOutcome>()
  const asking: { index: number; change: PlannedChange }[] = []
  for (const [index, { key, value }] of params.changes.entries()) {
    const found = settingEntryOrRefusal(key)
    if ('reason' in found) {
      results.set(index, { key, status: 'refused', reason: found.reason })
      continue
    }
    const { entry } = found
    const parsed = parseAgentSettingValue(entry, value, isTuiAgent)
    if (!parsed.ok) {
      results.set(index, { key, status: 'refused', reason: parsed.error })
      continue
    }
    let bot: Bot | null = null
    if (entry.target.kind === 'bot') {
      const target = targetBot(context, caller, params.botId)
      if ('reason' in target) {
        results.set(index, { key, status: 'refused', reason: target.reason })
        continue
      }
      if (!target.bot) {
        results.set(index, { key, status: 'refused', reason: 'Name the bot with --bot.' })
        continue
      }
      bot = target.bot
    }
    const level = levelFor(context.runtime, caller, entry.group)
    if (level === 'off') {
      results.set(index, {
        key,
        status: 'refused',
        reason: `${entry.label} is turned off for ${caller.kind === 'bot' ? 'bots' : 'agents'}. Change it in Orca Settings.`
      })
      continue
    }
    const before = readSettingValue(context, entry, bot)
    if (before === parsed.value) {
      results.set(index, { key, status: 'applied', before, after: before, unchanged: true })
      continue
    }
    const change: PlannedChange = { entry, value: parsed.value, before, bot }
    if (level === 'free') {
      results.set(index, await applyChange(context, caller, change, 'free'))
    } else {
      asking.push({ index, change })
    }
  }
  if (asking.length > 0) {
    const outcomes = await askForApproval(
      context,
      caller,
      asking.map((item) => item.change),
      params,
      params.wait === true
    )
    asking.forEach((item, position) => results.set(item.index, outcomes[position]))
  }
  return { results: params.changes.map((_, index) => results.get(index)!) }
}

export const AGENT_SETTINGS_METHODS = [
  defineMethod({
    name: 'agentSettings.list',
    permission: 'workspace',
    share: 'not-shared',
    params: AgentSettingsList,
    handler: (params, context): AgentSettingsListResult => {
      const caller = resolveSettingsCaller(context)
      const bot = botOfParams(context, caller, params.botId)
      const settings = AGENT_SETTINGS_REGISTRY.map((entry) => listItem(context, caller, entry, bot))
      return {
        settings: params.writable ? settings.filter((item) => item.level !== 'off') : settings,
        locked: AGENT_SETTINGS_LOCKED.map(({ key, label }) => ({ key, label }))
      }
    }
  }),
  defineMethod({
    name: 'agentSettings.get',
    permission: 'workspace',
    share: 'not-shared',
    params: AgentSettingsGet,
    handler: (params, context): AgentSettingsGetResult => {
      const found = settingEntryOrRefusal(params.key)
      if ('reason' in found) {
        throw new InvalidArgumentError(found.reason)
      }
      const caller = resolveSettingsCaller(context)
      return listItem(context, caller, found.entry, botOfParams(context, caller, params.botId))
    }
  }),
  defineMethod({
    name: 'agentSettings.set',
    permission: 'settings-write',
    share: 'not-shared',
    params: AgentSettingsSet,
    handler: setSettings
  }),
  defineMethod({
    name: 'agentSettings.log',
    permission: 'workspace',
    share: 'not-shared',
    params: null,
    handler: async (_params, context): Promise<AgentSettingsLogResult> => {
      // Grants of unknown bots are hidden, not deleted, so a bot list that is still loading cannot erase them.
      const names = new Map(context.runtime.bots.list().map((bot) => [bot.id, bot.name]))
      const allowances = (await listBotGroupAllowances()).flatMap(({ botId, ...rest }) => {
        const botName = names.get(botId)
        return botName === undefined ? [] : [{ botId, botName, ...rest }]
      })
      return { changes: await listAgentSettingsChanges(), allowances }
    }
  }),
  defineMethod({
    name: 'agentSettings.revokeAllowance',
    permission: 'settings-write',
    share: 'not-shared',
    params: AgentSettingsRevokeAllowance,
    handler: async (params, context) => {
      if (resolveSettingsCaller(context).kind !== 'person') {
        throw new InvalidArgumentError('Only you can remove an allowance, from Orca Settings.')
      }
      await revokeBotGroupAllowance(params.botId, params.group)
      return { revoked: true }
    }
  }),
  defineMethod({
    name: 'agentSettings.undo',
    permission: 'settings-write',
    share: 'not-shared',
    params: AgentSettingsUndo,
    handler: async (params, context) => {
      if (resolveSettingsCaller(context).kind !== 'person') {
        throw new InvalidArgumentError('Only you can undo a change, from Orca Settings.')
      }
      const change = await findAgentSettingsChange(params.id)
      const entry = change && settingEntryOrRefusal(change.key)
      if (!change || !entry || !('entry' in entry)) {
        throw new InvalidArgumentError('That change is no longer in the list.')
      }
      if (change.undone) {
        throw new InvalidArgumentError('That change was already undone.')
      }
      const { before } = change
      if (
        !(
          typeof before === 'string' ||
          typeof before === 'number' ||
          typeof before === 'boolean' ||
          before === null
        )
      ) {
        throw new InvalidArgumentError('There is no earlier value to put back.')
      }
      const bot = change.targetBotId
        ? (context.runtime.bots.list().find((item) => item.id === change.targetBotId) ?? null)
        : null
      await writeSettingValue(context, entry.entry, before, bot)
      await markAgentSettingsUndone(change.id)
      return { undone: true, key: change.key }
    }
  })
] as const
