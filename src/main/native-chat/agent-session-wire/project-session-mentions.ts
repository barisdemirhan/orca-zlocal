// The projects and workspaces a message names, resolved against this host's own store: the ids come
// from the message, everything said about them comes from here.
import type { AgentJournalMessageItem } from '../../../shared/agent-session/journal/agent-session-journal-types'
import { messageWords } from '../../../shared/agent-session/lifecycle/stopping/agent-session-stopped-history'
import {
  getRepoExecutionHostId,
  LOCAL_EXECUTION_HOST_ID,
  parseExecutionHostId,
  toRuntimeExecutionHostId,
  toSshExecutionHostId,
  type ExecutionHostId
} from '../../../shared/execution-host/execution-host'
import { resolveFolderWorkspaceHost } from '../../../shared/folder-workspaces/folder-workspace-execution-host'
import {
  MAX_PROJECT_MENTION_LINES,
  projectMentionContext,
  type ProjectMentionTarget
} from '../../../shared/native-chat/input/project-mention-context'
import { projectMentions } from '../../../shared/native-chat/input/project-mention-token'
import { isFolderRepo } from '../../../shared/repository/repo-kind'
import type { Repo } from '../../../shared/repository/repo-types'
import { parseWorkspaceKey } from '../../../shared/workspace/identity/workspace-scope'
import {
  composeWorktreeId,
  getRepoMainWorktreeId,
  splitWorktreeIdForFilesystem,
  worktreeIdentityKey,
  worktreeIdsEqual
} from '../../../shared/worktree/id'
import { listWorktreeGraph } from '../../git/worktrees/catalog/worktree-scan-cache'
import type { RuntimeStore } from '../../runtime/construction/runtime-store-contract'
import { getStructuredAgentSessionHost } from './host/structured-agent-session-registry'

export type ProjectMentionStore = { getRepos: () => readonly Repo[] } & Partial<
  Pick<
    RuntimeStore,
    'getAllWorktreeMeta' | 'getFolderWorkspaces' | 'getProjectGroups' | 'getSshTargets'
  >
>

export function createProjectSessionMentions(deps: {
  store: () => ProjectMentionStore
  /** Where the chat's agent runs; this computer when the chat has no record. */
  sessionHost?: (sessionId: string) => ExecutionHostId | undefined
  listWorktrees?: (repoPath: string) => Promise<readonly { path: string; branch: string }[]>
}): (sessionId: string, message: AgentJournalMessageItem) => Promise<string | null> {
  const sessionHostOf =
    deps.sessionHost ??
    ((sessionId: string) =>
      getStructuredAgentSessionHost()?.deps.store.getRecord(sessionId)?.location.executionHostId)
  const list = deps.listWorktrees ?? listWorktreeGraph

  const sshName = (store: ProjectMentionStore, host: ExecutionHostId | null): string | null => {
    const parsed = parseExecutionHostId(host)
    return parsed?.kind === 'ssh'
      ? (store.getSshTargets?.().find((target) => target.id === parsed.targetId)?.label ?? null)
      : null
  }

  const repoRow = (repos: readonly Repo[], repoId: string, host: ExecutionHostId) => {
    const rows = repos.filter((repo) => repo.id === repoId)
    return rows.find((repo) => getRepoExecutionHostId(repo) === host) ?? rows[0]
  }

  const projectTarget = (
    store: ProjectMentionStore,
    repoId: string,
    sessionHost: ExecutionHostId
  ): ProjectMentionTarget => {
    const repo = repoRow(store.getRepos(), repoId, sessionHost)
    if (!repo) {
      return { kind: 'unknown', mentioned: 'project' }
    }
    const host = getRepoExecutionHostId(repo)
    return {
      kind: 'project',
      name: repo.displayName,
      folder: isFolderRepo(repo),
      path: repo.path,
      host,
      hostName: sshName(store, host),
      selector: getRepoMainWorktreeId(repo)
    }
  }

  const folderWorkspaceTarget = (
    store: ProjectMentionStore,
    folderWorkspaceId: string
  ): ProjectMentionTarget => {
    const folderWorkspaces = store.getFolderWorkspaces?.() ?? []
    const workspace = folderWorkspaces.find((entry) => entry.id === folderWorkspaceId)
    if (!workspace) {
      return { kind: 'unknown', mentioned: 'workspace' }
    }
    const projectGroups = store.getProjectGroups?.() ?? []
    const repos = store.getRepos()
    const resolved = resolveFolderWorkspaceHost(
      { folderWorkspaces, projectGroups, repos },
      folderWorkspaceId
    )
    const host =
      resolved.kind === 'local'
        ? LOCAL_EXECUTION_HOST_ID
        : resolved.kind === 'ssh'
          ? toSshExecutionHostId(resolved.targetId)
          : resolved.kind === 'runtime'
            ? toRuntimeExecutionHostId(resolved.environmentId)
            : null
    return {
      kind: 'workspace',
      name: workspace.name,
      projectName: repos.find((repo) => repo.id === workspace.projectId)?.displayName ?? null,
      folder: true,
      path: workspace.folderPath,
      host,
      hostName: sshName(store, host),
      selector: `folder:${workspace.id}`
    }
  }

  const worktreeTarget = async (
    store: ProjectMentionStore,
    worktreeId: string,
    sessionHost: ExecutionHostId
  ): Promise<ProjectMentionTarget> => {
    const parsed = splitWorktreeIdForFilesystem(worktreeId)
    const allMeta = store.getAllWorktreeMeta?.() ?? {}
    const key = worktreeIdentityKey(worktreeId)
    const meta =
      allMeta[worktreeId] ??
      Object.entries(allMeta).find(([id]) => worktreeIdentityKey(id) === key)?.[1]
    const repo = parsed && repoRow(store.getRepos(), parsed.repoId, meta?.hostId ?? sessionHost)
    if (!parsed || !repo) {
      return { kind: 'unknown', mentioned: 'workspace' }
    }
    const host = getRepoExecutionHostId(repo)
    // A record stamped for another host's copy of the project says nothing about this one.
    const record = meta && (!meta.hostId || meta.hostId === host) ? meta : undefined
    const main = worktreeIdsEqual(worktreeId, getRepoMainWorktreeId(repo))
    const listed =
      host === LOCAL_EXECUTION_HOST_ID && !isFolderRepo(repo)
        ? await list(repo.path).catch(() => [])
        : []
    const found = listed.find((entry) =>
      worktreeIdsEqual(composeWorktreeId(repo.id, entry.path), worktreeId)
    )
    // A listing that came back without it outranks a saved record, which can outlive the checkout.
    if (!found && !main && (listed.length > 0 || !record)) {
      return { kind: 'unconfirmed', projectName: repo.displayName, repoId: repo.id }
    }
    const branch = found?.branch.replace(/^refs\/heads\//, '') || null
    return {
      kind: 'workspace',
      name: record?.displayName || branch || parsed.worktreePath.split(/[\\/]/).at(-1) || '',
      projectName: repo.displayName,
      folder: isFolderRepo(repo),
      branch,
      recorded: !found && !main && !(host === LOCAL_EXECUTION_HOST_ID && isFolderRepo(repo)),
      path: found?.path ?? parsed.worktreePath,
      host,
      hostName: sshName(store, host),
      selector: worktreeId
    }
  }

  return async (sessionId, message) => {
    const mentions = projectMentions(messageWords(message))
    if (mentions.length === 0) {
      return null
    }
    const store = deps.store()
    const sessionHost = sessionHostOf(sessionId) ?? LOCAL_EXECUTION_HOST_ID
    const targets = await Promise.all(
      mentions.slice(0, MAX_PROJECT_MENTION_LINES).map(async (mention) => {
        if (mention.kind === 'project') {
          return projectTarget(store, mention.repoId, sessionHost)
        }
        const scope = parseWorkspaceKey(mention.workspaceId)
        const id = scope?.type === 'worktree' ? scope.worktreeId : mention.workspaceId
        return scope?.type === 'folder'
          ? folderWorkspaceTarget(store, scope.folderWorkspaceId)
          : splitWorktreeIdForFilesystem(id)
            ? worktreeTarget(store, id, sessionHost)
            : folderWorkspaceTarget(store, id)
      })
    )
    return projectMentionContext(targets, sessionHost, mentions.length - targets.length)
  }
}

/** The bot lines, then the project ones; a project that can't be read keeps the bot lines. */
export function withProjectSessionMentions(
  botMentions: ReturnType<typeof createProjectSessionMentions>,
  deps: Parameters<typeof createProjectSessionMentions>[0]
): ReturnType<typeof createProjectSessionMentions> {
  const projects = createProjectSessionMentions(deps)
  return async (sessionId, message) => {
    const blocks = await Promise.all([
      botMentions(sessionId, message),
      projects(sessionId, message).catch(() => null)
    ])
    return blocks.filter(Boolean).join('\n\n') || null
  }
}
