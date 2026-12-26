import type { Bot } from '../../../../../shared/bot-types'
import { BotLaunchSchema } from '../../../../../shared/bots/bot-launch'
import { AGENT_HUB_DEFAULT_SETTINGS } from '../../../../../shared/agent-hub-default-settings'
import { isTuiAgent } from '../../../../../shared/agent-launch/catalog/tui-agent-config'
import type { AgentSettingValue } from '../../../../../shared/agent-settings-access/agent-settings-results'
import type { AgentSettingEntry } from '../../../../../shared/agent-settings-access/agent-settings-access'
import { SettingsUpdate } from '../../../../../shared/rpc-contract/client-ui/client-settings-params'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { assertTeamAllowsBots } from '../../../../bots/access/bot-team-policy'
import { InvalidArgumentError, type RpcContext } from '../../core'
import { applyBotUpdate } from '../bots-update'

type WriteContext = RpcContext

/** GlobalSettings keeps notifications under one name and the wire reads them under another. */
const CLIENT_READ_NAME: Record<string, string> = { notifications: 'hostNotifications' }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function scalar(value: unknown): AgentSettingValue | undefined {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? value
    : value === null
      ? null
      : undefined
}

function followPath(root: unknown, path: readonly string[]): unknown {
  return path.reduce<unknown>((node, step) => (isRecord(node) ? node[step] : undefined), root)
}

export function readBotField(bot: Bot, field: 'model' | 'effort' | 'fastMode' | 'name' | 'paused') {
  switch (field) {
    case 'model':
      return bot.launch?.model ?? null
    case 'effort':
      return bot.launch?.options?.effort ?? null
    case 'fastMode':
      return bot.launch?.options?.fastMode === 'true'
    case 'name':
      return bot.name
    case 'paused':
      return bot.paused === true
  }
}

/** The value now; undefined when it cannot be read here (a bot key without a bot). */
export function readSettingValue(
  context: Pick<RpcContext, 'runtime'>,
  entry: AgentSettingEntry,
  bot: Bot | null
): AgentSettingValue | undefined {
  const { target } = entry
  if (target.kind === 'bot') {
    return bot ? readBotField(bot, target.field) : undefined
  }
  const stored: Record<string, unknown> = { ...context.runtime.readGlobalSettings() }
  if (target.kind === 'store') {
    return scalar(stored[target.setting] ?? Reflect.get(AGENT_HUB_DEFAULT_SETTINGS, target.setting))
  }
  const clientRead = (name: string): unknown =>
    Object.fromEntries(Object.entries(context.runtime.getClientSettings()))[name]
  if (target.kind === 'client') {
    const value = clientRead(target.setting)
    return scalar(target.setting === 'defaultTuiAgent' ? (value ?? null) : value)
  }
  const root =
    target.via === 'client'
      ? clientRead(CLIENT_READ_NAME[target.setting] ?? target.setting)
      : stored[target.setting]
  return scalar(followPath(root, target.path))
}

function withPath(root: unknown, path: readonly string[], value: AgentSettingValue): unknown {
  const [head, ...rest] = path
  const base = isRecord(root) ? root : {}
  return { ...base, [head]: rest.length ? withPath(base[head], rest, value) : value }
}

async function writeClient(context: WriteContext, patch: Record<string, unknown>): Promise<void> {
  const parsed = SettingsUpdate.safeParse(patch)
  if (!parsed.success) {
    throw new InvalidArgumentError(parsed.error.issues[0]?.message ?? 'Invalid setting')
  }
  await context.runtime.clientSettings.update(parsed.data)
}

async function writeBot(
  context: WriteContext,
  bot: Bot,
  field: 'model' | 'effort' | 'fastMode' | 'name' | 'paused',
  value: AgentSettingValue
): Promise<void> {
  if (field === 'name' || field === 'paused') {
    await applyBotUpdate({ botId: bot.id, updates: { [field]: value } }, context)
    return
  }
  const { model, options = {} } = bot.launch ?? {}
  const nextOptions: Record<string, string> = { ...options }
  let nextModel = model
  if (field === 'model') {
    nextModel = typeof value === 'string' ? value : undefined
  } else if (field === 'effort') {
    if (typeof value === 'string') {
      nextOptions.effort = value
    } else {
      delete nextOptions.effort
    }
  } else {
    nextOptions.fastMode = value === true ? 'true' : 'false'
  }
  const launch = {
    ...(nextModel ? { model: nextModel } : {}),
    ...(Object.keys(nextOptions).length ? { options: nextOptions } : {})
  }
  const checked = BotLaunchSchema.safeParse(launch)
  if (!checked.success) {
    throw new InvalidArgumentError(`${field} is not a choice this bot's agent accepts.`)
  }
  await applyBotUpdate(
    { botId: bot.id, updates: { launch: Object.keys(launch).length ? checked.data : null } },
    context
  )
}

/** Writes a value the registry and parser already checked; throws with the reason when it cannot. */
export async function writeSettingValue(
  context: WriteContext,
  entry: AgentSettingEntry,
  value: AgentSettingValue,
  bot: Bot | null
): Promise<void> {
  const { target } = entry
  if (target.kind === 'bot') {
    if (!bot) {
      throw new InvalidArgumentError('Name the bot with --bot.')
    }
    return writeBot(context, bot, target.field, value)
  }
  if (target.kind === 'store' || (target.kind === 'nested' && target.via === 'store')) {
    if (target.setting === 'agentSettingsAccess') {
      throw new InvalidArgumentError('Change this from the Orca desktop app.')
    }
    const next =
      target.kind === 'store'
        ? value
        : withPath(stored(context, target.setting), target.path, value)
    context.runtime.writeGlobalSettings(
      Object.fromEntries([[target.setting, next]]) as Partial<GlobalSettings>
    )
    return
  }
  if (target.kind === 'client') {
    if (
      target.setting === 'defaultTuiAgent' &&
      typeof value === 'string' &&
      value !== 'blank' &&
      !isTuiAgent(value)
    ) {
      throw new InvalidArgumentError(`${value} is not an agent id.`)
    }
    if (target.setting === 'botsEnabled' && value === true) {
      assertTeamAllowsBots()
    }
    return writeClient(context, { [target.setting]: value })
  }
  const wire = CLIENT_READ_NAME[target.setting] ?? target.setting
  const current = Object.fromEntries(Object.entries(context.runtime.getClientSettings()))[wire]
  // Notifications are merged by the host; the cleanup rules go whole so no sibling is lost.
  const patch =
    wire === 'hostNotifications'
      ? withPath({}, target.path, value)
      : withPath(current, target.path, value)
  return writeClient(context, { [wire]: patch })
}

function stored(context: Pick<RpcContext, 'runtime'>, setting: string): unknown {
  return Object.fromEntries(Object.entries({ ...context.runtime.readGlobalSettings() }))[setting]
}
