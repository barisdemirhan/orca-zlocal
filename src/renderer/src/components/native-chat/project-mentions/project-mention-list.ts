// Which projects and workspaces `@` lists and in what order. A row's value shares the menu's list
// with bot keys and file paths; its NUL lead keeps it apart from both.
import {
  rankNativeChatRoomMembers,
  type NativeChatRoomMemberMatch
} from '../../../../../shared/native-chat/input/native-chat-room-mentions'
import {
  projectMentionToken,
  workspaceMentionToken
} from '../../../../../shared/native-chat/input/project-mention-token'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'

export type MentionWorkspace = {
  id: string
  name: string
  branch: string | null
  usedAt: number
}

export type MentionProject = {
  repoId: string
  name: string
  path: string
  folder: boolean
  hostId: ExecutionHostId
  usedAt: number
  /** Most recently used first. */
  workspaces: readonly MentionWorkspace[]
}

/** As many projects as bare `@` shows; typing reaches the rest. */
export const SHOWN_MENTION_PROJECTS = 4
const RECENT_ROWS = 3

const PROJECT_ROW = '\u0000project:'
const WORKSPACE_ROW = '\u0000workspace:'

export const projectRowValue = (repoId: string): string => `${PROJECT_ROW}${repoId}`
export const workspaceRowValue = (id: string): string => `${WORKSPACE_ROW}${id}`
export const isProjectRowValue = (value: string): boolean => value.startsWith(PROJECT_ROW)
export const isMentionRowValue = (value: string): boolean =>
  isProjectRowValue(value) || value.startsWith(WORKSPACE_ROW)

/** How a pick is remembered beside the bots' recents. */
export const projectRecentKey = (repoId: string): string => `project:${repoId}`
export const workspaceRecentKey = (id: string): string => `workspace:${id}`

export type MentionRowPick = { token: string; recentKey: string }

/** What picking a project or workspace row puts in the draft. */
export function mentionRowPick(
  projects: readonly MentionProject[],
  value: string
): MentionRowPick | undefined {
  for (const project of projects) {
    if (value === projectRowValue(project.repoId)) {
      return {
        token: projectMentionToken({ id: project.repoId, displayName: project.name }),
        recentKey: projectRecentKey(project.repoId)
      }
    }
    const workspace = project.workspaces.find((entry) => workspaceRowValue(entry.id) === value)
    if (workspace) {
      return {
        token: workspaceMentionToken(workspace),
        recentKey: workspaceRecentKey(workspace.id)
      }
    }
  }
  return undefined
}

/** The chat's own project first, then the ones picked from `@`, then the ones last worked in. */
export function orderMentionProjects(
  projects: readonly MentionProject[],
  chatRepoId: string | null,
  recent: readonly string[]
): MentionProject[] {
  const picked = (project: MentionProject): number => {
    const index = recent.findIndex(
      (key) =>
        key === projectRecentKey(project.repoId) ||
        project.workspaces.some((workspace) => key === workspaceRecentKey(workspace.id))
    )
    return index === -1 ? recent.length : index
  }
  return [...projects].sort(
    (a, b) =>
      Number(b.repoId === chatRepoId) - Number(a.repoId === chatRepoId) ||
      picked(a) - picked(b) ||
      b.usedAt - a.usedAt ||
      a.name.localeCompare(b.name)
  )
}

type MentionMember = Parameters<typeof rankNativeChatRoomMembers>[0][number]

export type MentionRows = {
  /** Row values in menu order: Recent, then Bots, then Projects. */
  recent: string[]
  bots: string[]
  projects: string[]
  /** Projects bare `@` leaves out. */
  more: number
  unavailable: string[]
  matches: NativeChatRoomMemberMatch[]
}

export const NO_MENTION_ROWS: MentionRows = {
  recent: [],
  bots: [],
  projects: [],
  more: 0,
  unavailable: [],
  matches: []
}

/** `projects` come already ordered. Bare `@` merges bots, projects and workspaces under Recent. */
export function arrangeMentionRows(
  members: readonly MentionMember[],
  projects: readonly MentionProject[],
  query: string,
  recent: readonly string[]
): MentionRows {
  const bare = query.trim() === ''
  const leading: { value: string; botKey?: string }[] = []
  if (bare) {
    for (const key of recent) {
      const member = members.find(
        (entry) => (entry.recentKey ?? entry.name) === key && !entry.unavailable
      )
      const value = member
        ? (member.key ?? member.name)
        : projects
            .flatMap((project) => [
              { key: projectRecentKey(project.repoId), value: projectRowValue(project.repoId) },
              ...project.workspaces.map((workspace) => ({
                key: workspaceRecentKey(workspace.id),
                value: workspaceRowValue(workspace.id)
              }))
            ])
            .find((row) => row.key === key)?.value
      if (value !== undefined && leading.length < RECENT_ROWS) {
        leading.push({ value, botKey: member ? key : undefined })
      }
    }
  }
  const ranked = rankNativeChatRoomMembers(
    members,
    query,
    bare ? leading.flatMap((row) => row.botKey ?? []) : recent
  )
  const bots = ranked.matches
    .slice(bare ? ranked.recentCount : 0)
    .filter((match) => !match.unavailable)
    .map((match) => match.value)
  const projectMatches = bare
    ? []
    : rankNativeChatRoomMembers(
        projects.map((project) => ({
          name: project.name,
          key: projectRowValue(project.repoId),
          recentKey: projectRecentKey(project.repoId)
        })),
        query,
        recent
      ).matches
  const listed = bare
    ? projects.slice(0, SHOWN_MENTION_PROJECTS).map((project) => projectRowValue(project.repoId))
    : projectMatches.map((match) => match.value)
  return {
    recent: leading.map((row) => row.value),
    bots,
    projects: listed,
    more: bare ? Math.max(0, projects.length - SHOWN_MENTION_PROJECTS) : 0,
    unavailable: ranked.matches.filter((match) => match.unavailable).map((match) => match.value),
    matches: [...ranked.matches, ...projectMatches]
  }
}

/** A project's drill: the whole project, then its workspaces that `filter` leaves. */
export function arrangeWorkspaceRows(
  project: MentionProject,
  filter: string
): { values: string[]; first: number; matches: NativeChatRoomMemberMatch[] } {
  const whole = projectRowValue(project.repoId)
  const typed = filter.trim()
  if (!typed) {
    return {
      values: [whole, ...project.workspaces.map((workspace) => workspaceRowValue(workspace.id))],
      first: 0,
      matches: []
    }
  }
  const { matches } = rankNativeChatRoomMembers(
    project.workspaces.map((workspace) => ({
      name: workspace.name,
      key: workspaceRowValue(workspace.id),
      detail: workspace.branch ?? undefined
    })),
    typed
  )
  return {
    values: [whole, ...matches.map((match) => match.value)],
    // What was typed names a workspace, so Enter takes the best one rather than the whole project.
    first: matches.length > 0 ? 1 : 0,
    matches
  }
}
