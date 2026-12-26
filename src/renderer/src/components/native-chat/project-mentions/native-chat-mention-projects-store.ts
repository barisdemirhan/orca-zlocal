// The projects `@` can name, read from the store only while the menu is open.
import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useAppStore } from '@/store'
import type { AppState } from '@/store/types'
import { chatWorkspaceByTabId } from '@/lib/agent-session/tab-identity/structured-chat-tab-index'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { isRepoHiddenFromProjects } from '../../../../../shared/project/catalog/hidden-projects'
import { isFolderRepo } from '../../../../../shared/repository/repo-kind'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { parseWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'
import { splitWorktreeId } from '../../../../../shared/worktree/id'
import {
  selectFolderWorkspaces,
  selectWorktreesByRepo
} from '@/store/workspaces/catalog/workspace-record-fields'
import type { MentionProject, MentionWorkspace } from './project-mention-list'

type Catalog = Pick<
  AppState,
  'repos' | 'worktreesByRepo' | 'folderWorkspaces' | 'projectHostSetups'
>

/** The project ids a repo's task folders may be filed under. */
function projectIdsOf(catalog: Catalog, repoId: string): Set<string> {
  return new Set([
    repoId,
    ...catalog.projectHostSetups
      .filter((setup) => setup.repoId === repoId)
      .map((setup) => setup.projectId)
  ])
}

function workspacesOf(catalog: Catalog, repo: Repo): MentionWorkspace[] {
  const folder = isFolderRepo(repo)
  const projectIds = projectIdsOf(catalog, repo.id)
  const worktrees = (selectWorktreesByRepo(catalog)[repo.id] ?? [])
    // A folder project's root entry is the project itself.
    .filter((worktree) => !worktree.isArchived && !(folder && worktree.path === repo.path))
    .map((worktree) => ({
      id: worktree.id,
      name: worktree.displayName,
      branch: worktree.branch.replace(/^refs\/heads\//, '') || null,
      usedAt: worktree.lastActivityAt
    }))
  const folders = selectFolderWorkspaces(catalog)
    .filter(
      (workspace) =>
        !workspace.isArchived && workspace.projectId && projectIds.has(workspace.projectId)
    )
    .map((workspace) => ({
      id: workspace.id,
      name: workspace.name,
      branch: null,
      usedAt: workspace.lastActivityAt
    }))
  return [...worktrees, ...folders].sort((a, b) => b.usedAt - a.usedAt)
}

export function listMentionProjects(catalog: Catalog): MentionProject[] {
  const seen = new Set<string>()
  return catalog.repos.flatMap((repo) => {
    if (seen.has(repo.id) || isRepoHiddenFromProjects(repo)) {
      return []
    }
    seen.add(repo.id)
    const workspaces = workspacesOf(catalog, repo)
    return {
      repoId: repo.id,
      name: repo.displayName,
      path: repo.path,
      folder: isFolderRepo(repo),
      hostId: getRepoExecutionHostId(repo),
      usedAt: Math.max(0, ...workspaces.map((workspace) => workspace.usedAt)),
      workspaces
    }
  })
}

/** The project the chat's own workspace belongs to. */
export function chatRepoId(catalog: Catalog, workspaceKey: string | null): string | null {
  if (!workspaceKey) {
    return null
  }
  const scope = parseWorkspaceKey(workspaceKey)
  if (scope?.type === 'folder') {
    const projectId = selectFolderWorkspaces(catalog).find(
      (workspace) => workspace.id === scope.folderWorkspaceId
    )?.projectId
    return projectId
      ? (catalog.repos.find((repo) => projectIdsOf(catalog, repo.id).has(projectId))?.id ?? null)
      : null
  }
  return splitWorktreeId(scope?.worktreeId ?? workspaceKey)?.repoId ?? null
}

type MentionProjects = { projects: readonly MentionProject[]; chatRepoId: string | null }
const NONE: MentionProjects = { projects: [], chatRepoId: null }
const NO_NAMES: readonly string[] = []

export function useNativeChatMentionProjects(
  active: boolean,
  chat: { terminalTabId: string; structuredWorktreeId: string | undefined }
): MentionProjects {
  const { terminalTabId, structuredWorktreeId } = chat
  const slice = useAppStore(
    useShallow((state) =>
      active
        ? {
            repos: state.repos,
            worktreesByRepo: selectWorktreesByRepo(state),
            folderWorkspaces: selectFolderWorkspaces(state),
            projectHostSetups: state.projectHostSetups,
            workspaceKey:
              structuredWorktreeId ?? chatWorkspaceByTabId(state.tabsByWorktree, terminalTabId)
          }
        : null
    )
  )
  return useMemo(
    () =>
      slice
        ? {
            projects: listMentionProjects(slice),
            chatRepoId: chatRepoId(slice, slice.workspaceKey ?? null)
          }
        : NONE,
    [slice]
  )
}

/** Project names, which keep an `@` query with spaces open as bot names do. */
export function useMentionProjectNames(active: boolean): readonly string[] {
  return useAppStore(
    useShallow((state) =>
      active
        ? state.repos.filter((repo) => !isRepoHiddenFromProjects(repo)).map((r) => r.displayName)
        : NO_NAMES
    )
  )
}
