// What the agent is told about the projects and workspaces a message names: where each one lives, and
// how to read or run there from the computer the agent runs on. Built only from the host's own data.
import { inert } from '../../bots/bot-mention-context'
import {
  LOCAL_EXECUTION_HOST_ID,
  parseExecutionHostId,
  type ExecutionHostId
} from '../../execution-host/execution-host'

export const MAX_PROJECT_MENTION_LINES = 8

export type ProjectMentionPlace = {
  path: string
  /** Null when Orca can't tell which computer holds it. */
  host: ExecutionHostId | null
  /** The SSH target's label. */
  hostName?: string | null
  /** What `--worktree` takes for it on the Orca that has it. */
  selector: string
}

export type ProjectMentionTarget =
  | { kind: 'unknown'; mentioned: 'project' | 'workspace' }
  | { kind: 'unconfirmed'; projectName: string; repoId: string }
  | ({ kind: 'project'; name: string; folder: boolean } & ProjectMentionPlace)
  | ({
      kind: 'workspace'
      name: string
      projectName: string | null
      folder: boolean
      branch?: string | null
      /** Known from Orca's saved record only; nothing listed it now. */
      recorded?: boolean
    } & ProjectMentionPlace)

const STAY = "Don't start work there unless the user asks."
const UNSAFE_IN_CODE = /[`<>\p{Cc}\p{Zl}\p{Zp}]/u
// Inside double quotes these still expand or end the argument in one of bash, zsh, PowerShell or cmd.
const UNSAFE_IN_ARGUMENT = /["$%!]|\\\\|\\$/

const named = (name: string): string => JSON.stringify(inert(name))

/** A path or branch as typed in a code span, or JSON-quoted when a span can't hold it. */
function quoted(text: string): string {
  if (!UNSAFE_IN_CODE.test(text)) {
    return `\`${text}\``
  }
  return JSON.stringify(text).replace(
    /[<>\u2028\u2029]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
  )
}

function howToReach(place: ProjectMentionPlace, sessionHost: ExecutionHostId): string {
  if (place.host === sessionHost) {
    return 'Read or run there directly.'
  }
  const host = parseExecutionHostId(place.host)
  if (!host) {
    return "Orca can't tell which computer it is on. Tell the user if you need to read or run there."
  }
  const agentOnOrcaHost = sessionHost === LOCAL_EXECUTION_HOST_ID
  const where =
    host.kind === 'local'
      ? 'It is on the computer running Orca'
      : host.kind === 'ssh'
        ? `It is on the SSH host ${named(place.hostName || host.targetId)}`
        : `It is on a paired Orca server${place.hostName ? ` ${named(place.hostName)}` : ''}`
  const away = `${where}, so those files are not on ${agentOnOrcaHost ? 'this computer' : 'the computer you run on'}.`
  // Only the Orca host's own CLI routes here; from an SSH chat no command is known to reach.
  const server = host.kind === 'runtime' ? host.environmentId : null
  const runnable =
    agentOnOrcaHost &&
    !UNSAFE_IN_CODE.test(place.selector) &&
    !UNSAFE_IN_ARGUMENT.test(place.selector) &&
    (server === null || /^[\w-]+$/.test(server))
  if (!runnable) {
    return `${away} Tell the user if you need to read or run there.`
  }
  const environment = server === null ? '' : ` --environment ${server}`
  return `${away} To read or run there, run \`orca terminal create${environment} --worktree "id:${place.selector}" --command "…"\`, then read its output with \`orca terminal read${environment} --terminal <handle>\`.`
}

function paragraph(target: ProjectMentionTarget, sessionHost: ExecutionHostId): string {
  if (target.kind === 'unknown') {
    return `The user mentioned a ${target.mentioned} that Orca can't find on this computer. Tell the user.`
  }
  if (target.kind === 'unconfirmed') {
    const id = /^[\w-]+$/.test(target.repoId)
      ? ` \`orca worktree list --repo id:${target.repoId}\` lists the ones Orca can see.`
      : ''
    return `The user mentioned a workspace of project ${named(target.projectName)}, but Orca can't confirm that it belongs to that project, so no path is given.${id} Tell the user.`
  }
  if (target.kind === 'project') {
    const kind = target.folder ? 'a folder' : 'a git repository'
    return `${named(target.name)} is the user's Orca project (${kind}) at ${quoted(target.path)}. ${howToReach(target, sessionHost)} ${STAY}`
  }
  const of = target.projectName === null ? '' : ` of project ${named(target.projectName)}`
  const what = target.folder ? 'folder workspace' : 'workspace'
  const branch = target.branch ? ` (branch ${quoted(target.branch)})` : ''
  const recorded = target.recorded
    ? " This is Orca's last record of it; it could not be listed now."
    : ''
  return `${named(target.name)} is the user's Orca ${what}${of} at ${quoted(target.path)}${branch}.${recorded} ${howToReach(target, sessionHost)} ${STAY}`
}

/** One paragraph per mention, in message order; null for none. `sessionHost` is where the agent runs;
 *  `left` counts mentions not resolved because of the limit. */
export function projectMentionContext(
  targets: readonly ProjectMentionTarget[],
  sessionHost: ExecutionHostId,
  left = 0
): string | null {
  if (targets.length === 0) {
    return null
  }
  const lines = targets
    .slice(0, MAX_PROJECT_MENTION_LINES)
    .map((target) => paragraph(target, sessionHost))
  const omitted = left + Math.max(0, targets.length - MAX_PROJECT_MENTION_LINES)
  if (omitted > 0) {
    lines.push(
      `${omitted} more mentioned projects or workspaces were left out. Tell the user if you need them.`
    )
  }
  return `<orca_context>${lines.join('\n\n')}</orca_context>`
}
