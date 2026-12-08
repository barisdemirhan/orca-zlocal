import { randomUUID } from 'node:crypto'
import type { Bot } from '../../../../../shared/bot-types'
import type {
  AgentSettingEntry,
  AgentSettingsChangeEntry
} from '../../../../../shared/agent-settings-access/agent-settings-access'
import type {
  AgentSettingChangeOutcome,
  AgentSettingValue
} from '../../../../../shared/agent-settings-access/agent-settings-results'
import { AgentHubError } from '../../../agent-hub/agent-hub-error'
import type { RpcContext } from '../../core'
import { resolveAgentHubPanes } from '../agent-hub-caller'
import { allowBotGroupUntilRestart, recordAgentSettingsChange } from './agent-settings-log'
import { levelFor, type SettingsCaller } from './agent-settings-policy'
import { writeSettingValue } from './agent-settings-store'

export type PlannedChange = {
  entry: AgentSettingEntry
  value: AgentSettingValue
  before: AgentSettingValue | undefined
  bot: Bot | null
}

export type CardParams = {
  callerTerminalHandle?: string
  callerPaneKey?: string
  callerSessionId?: string
}

const APPROVAL_TIMEOUT_MS = 15 * 60 * 1000
const APPROVE = 'Approve'
const DENY = 'Deny'
const ALWAYS = 'Approve and always allow this bot'

const show = (value: unknown): string => (value === undefined ? 'unset' : String(value))

function actorOf(caller: SettingsCaller): AgentSettingsChangeEntry['actor'] {
  return caller.kind === 'bot'
    ? { kind: 'bot', botId: caller.bot.id, name: caller.bot.name }
    : { kind: 'agent' }
}

/** Writes one change and logs it; refused when it throws. */
export async function applyChange(
  context: RpcContext,
  caller: SettingsCaller,
  change: PlannedChange,
  via: 'free' | 'approved'
): Promise<AgentSettingChangeOutcome> {
  const { entry, value, before, bot } = change
  try {
    await writeSettingValue(context, entry, value, bot)
  } catch (error) {
    return {
      key: entry.key,
      status: 'refused',
      reason: error instanceof Error ? error.message : String(error)
    }
  }
  recordAgentSettingsChange({
    key: entry.key,
    label: entry.label,
    actor: actorOf(caller),
    ...(bot ? { targetBotId: bot.id } : {}),
    before,
    after: value,
    via
  })
  return { key: entry.key, status: 'applied', before, after: value }
}

function questionFor(caller: SettingsCaller, changes: PlannedChange[]): string {
  const who = caller.kind === 'bot' ? caller.bot.name : 'An agent'
  const lines = changes.map(
    ({ entry, before, value, bot }) =>
      `${entry.label}${bot && caller.kind !== 'bot' ? ` (${bot.name})` : ''}: ${show(before)} → ${show(value)}`
  )
  return lines.length === 1
    ? `${who} wants to change ${lines[0]}`
    : `${who} wants to change ${lines.length} settings:\n${lines.join('\n')}`
}

/** Settles a card's answer into outcomes, re-reading the access settings first. */
async function settle(
  context: RpcContext,
  caller: SettingsCaller,
  changes: PlannedChange[],
  answer: { answer: string; by: string }
): Promise<AgentSettingChangeOutcome[]> {
  const refuse = (reason: string) =>
    changes.map(({ entry }): AgentSettingChangeOutcome => ({
      key: entry.key,
      status: 'refused',
      reason
    }))
  if (answer.by === 'timeout') {
    return refuse('Nobody answered in time.')
  }
  if (answer.answer !== APPROVE && answer.answer !== ALWAYS) {
    return refuse('The user denied it.')
  }
  const outcomes: AgentSettingChangeOutcome[] = []
  for (const change of changes) {
    outcomes.push(
      levelFor(context.runtime, caller, change.entry.group) === 'off'
        ? { key: change.entry.key, status: 'refused', reason: 'Access was turned off meanwhile.' }
        : await applyChange(context, caller, change, 'approved')
    )
  }
  if (answer.answer === ALWAYS && caller.kind === 'bot') {
    for (const group of new Set(changes.map(({ entry }) => entry.group))) {
      if (levelFor(context.runtime, caller, group) === 'ask') {
        allowBotGroupUntilRestart(caller.bot.id, group)
      }
    }
  }
  return outcomes
}

/**
 * One card for all changes that need approval. With `wait` the outcomes come back after the answer;
 * otherwise they are `pending` and the change applies whenever the user answers.
 */
export async function askForApproval(
  context: RpcContext,
  caller: SettingsCaller,
  changes: PlannedChange[],
  cardParams: CardParams,
  wait: boolean
): Promise<AgentSettingChangeOutcome[]> {
  const refuseAll = (reason: string) =>
    changes.map(({ entry }): AgentSettingChangeOutcome => ({
      key: entry.key,
      status: 'refused',
      reason
    }))
  let panes: ReturnType<typeof resolveAgentHubPanes>
  try {
    panes = resolveAgentHubPanes(
      {
        ...cardParams,
        callerSessionId:
          caller.kind === 'agent' || caller.kind === 'bot' ? caller.sessionId : undefined
      },
      context
    )
  } catch {
    return refuseAll('Run this inside an agent terminal or a bot chat so Orca can ask the user.')
  }
  const requestId = randomUUID()
  const options = caller.kind === 'bot' ? [APPROVE, DENY, ALWAYS] : [APPROVE, DENY]
  const asked = context.runtime.agentHub.ask(
    panes.caller,
    panes.target,
    { question: questionFor(caller, changes), options, multi: false },
    APPROVAL_TIMEOUT_MS,
    requestId
  )
  const settled = asked.then((answer) => settle(context, caller, changes, answer))
  settled.catch(() => {})
  if (wait) {
    try {
      return await settled
    } catch (error) {
      return refuseAll(error instanceof Error ? error.message : String(error))
    }
  }
  // A failure to reach the desktop surfaces here, before the first microtask settles.
  const early = await Promise.race([
    asked.then(
      () => null,
      (error: unknown) => error
    ),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 0))
  ])
  if (early instanceof AgentHubError) {
    return refuseAll('Orca needs the desktop app open with the Agent Hub on to ask you.')
  }
  return changes.map(({ entry }) => ({ key: entry.key, status: 'pending', requestId }))
}
