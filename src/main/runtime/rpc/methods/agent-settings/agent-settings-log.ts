import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import {
  AGENT_SETTINGS_GROUPS,
  type AgentSettingsChangeEntry,
  type AgentSettingsGroupId
} from '../../../../../shared/agent-settings-access/agent-settings-access'
import { lazyZodSchema } from '../../../../../shared/schema/lazy-zod-schema'
import { writeFileAtomically } from '../../../../filesystem/atomic-file-publication'
import { getProfileUserDataPath } from '../../../../orca-profiles/profile-storage-paths'

const LOG_LIMIT = 50
const FILE_NAME = 'agent-settings-log.json'

export type AgentSettingsAllowance = { botId: string; group: AgentSettingsGroupId; at: number }

const ChangeSchema = lazyZodSchema(() =>
  z.object({
    id: z.string(),
    at: z.number(),
    key: z.string(),
    label: z.string(),
    actor: z.object({
      kind: z.enum(['agent', 'bot']),
      botId: z.string().optional(),
      name: z.string().optional()
    }),
    targetBotId: z.string().optional(),
    before: z.unknown(),
    after: z.unknown(),
    via: z.enum(['free', 'approved']),
    undone: z.boolean().optional()
  })
)

const AllowanceSchema = lazyZodSchema(() =>
  z.object({ botId: z.string(), group: z.string(), at: z.number() })
)

const FileSchema = lazyZodSchema(() =>
  z.object({
    changes: z.array(z.unknown()).catch([]),
    allowances: z.array(z.unknown()).catch([])
  })
)

let entries: AgentSettingsChangeEntry[] = []
let allowances: AgentSettingsAllowance[] = []
// undefined: not resolved yet; null: no profile directory (tests), so nothing is saved.
let file: string | null | undefined
let loading: Promise<void> | null = null
let writes: Promise<unknown> = Promise.resolve()

/** Tests point the log at a temp file, or null for memory only; it also drops what was loaded. */
export function setAgentSettingsLogFile(path: string | null): void {
  file = path
  entries = []
  allowances = []
  loading = null
  writes = Promise.resolve()
}

function resolveFile(): string | null {
  if (file === undefined) {
    try {
      file = join(getProfileUserDataPath(), FILE_NAME)
    } catch {
      file = null
    }
  }
  return file
}

const allowanceKey = (botId: string, group: string): string => `${botId}:${group}`

async function readFromDisk(path: string): Promise<{
  changes: AgentSettingsChangeEntry[]
  allowances: AgentSettingsAllowance[]
}> {
  const text = await readFile(path, 'utf8').catch(() => null)
  if (text === null) {
    return { changes: [], allowances: [] }
  }
  try {
    const parsed = FileSchema.safeParse(JSON.parse(text))
    if (!parsed.success) {
      return { changes: [], allowances: [] }
    }
    const changes = parsed.data.changes.flatMap((item) => {
      const change = ChangeSchema.safeParse(item)
      return change.success ? [change.data as AgentSettingsChangeEntry] : []
    })
    const grants = parsed.data.allowances.flatMap((item) => {
      const grant = AllowanceSchema.safeParse(item)
      return grant.success &&
        (AGENT_SETTINGS_GROUPS as readonly string[]).includes(grant.data.group)
        ? [grant.data as AgentSettingsAllowance]
        : []
    })
    return { changes, allowances: grants }
  } catch {
    return { changes: [], allowances: [] }
  }
}

/** Loads the saved file once and merges it under anything recorded before the load finished. */
function ensureLoaded(): Promise<void> {
  if (!loading) {
    const path = resolveFile()
    loading = path
      ? readFromDisk(path).then((saved) => {
          const seen = new Set(entries.map((entry) => entry.id))
          entries = [...entries, ...saved.changes.filter((entry) => !seen.has(entry.id))]
            .sort((a, b) => b.at - a.at)
            .slice(0, LOG_LIMIT)
          const keys = new Set(allowances.map((item) => allowanceKey(item.botId, item.group)))
          allowances = [
            ...allowances,
            ...saved.allowances.filter((item) => !keys.has(allowanceKey(item.botId, item.group)))
          ]
        })
      : Promise.resolve()
  }
  return loading
}

/** Saves the current snapshot after the load, one write at a time. */
function persist(): Promise<void> {
  const write = writes.then(async () => {
    await ensureLoaded()
    const path = resolveFile()
    if (path) {
      writeFileAtomically(path, JSON.stringify({ changes: entries, allowances }))
    }
  })
  writes = write.catch(() => undefined)
  return write
}

/** Waits for the saved log; call it before reading the log or an allowance. */
export function loadAgentSettingsLog(): Promise<void> {
  return ensureLoaded()
}

/** Resolves once everything recorded so far is on disk. */
export function flushAgentSettingsLog(): Promise<void> {
  return persist()
}

export function recordAgentSettingsChange(
  entry: Omit<AgentSettingsChangeEntry, 'id' | 'at'>
): AgentSettingsChangeEntry {
  const recorded = { ...entry, id: randomUUID(), at: Date.now() }
  entries = [recorded, ...entries].slice(0, LOG_LIMIT)
  void persist().catch(() => undefined)
  return recorded
}

export async function listAgentSettingsChanges(): Promise<AgentSettingsChangeEntry[]> {
  await ensureLoaded()
  return entries.map((entry) => ({ ...entry }))
}

export async function findAgentSettingsChange(
  id: string
): Promise<AgentSettingsChangeEntry | undefined> {
  await ensureLoaded()
  return entries.find((entry) => entry.id === id)
}

export async function markAgentSettingsUndone(id: string): Promise<void> {
  await ensureLoaded()
  entries = entries.map((entry) => (entry.id === id ? { ...entry, undone: true } : entry))
  await persist()
}

/** Saved until the user removes it in Settings; the policy honours it only while the group asks. */
export function allowBotGroup(botId: string, group: AgentSettingsGroupId): void {
  if (!isBotGroupAllowed(botId, group)) {
    allowances = [...allowances, { botId, group, at: Date.now() }]
  }
  void persist().catch(() => undefined)
}

/** False until the saved file has loaded, which only makes the bot ask again. */
export function isBotGroupAllowed(botId: string, group: string): boolean {
  void ensureLoaded()
  return allowances.some((item) => item.botId === botId && item.group === group)
}

export async function listBotGroupAllowances(): Promise<AgentSettingsAllowance[]> {
  await ensureLoaded()
  return allowances.map((item) => ({ ...item }))
}

export async function revokeBotGroupAllowance(
  botId: string,
  group: AgentSettingsGroupId
): Promise<void> {
  await ensureLoaded()
  allowances = allowances.filter((item) => !(item.botId === botId && item.group === group))
  await persist()
}
