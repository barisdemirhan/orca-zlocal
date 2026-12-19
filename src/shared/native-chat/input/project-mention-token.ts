// A project, or one of its workspaces, picked under `@` in a chat: the message names it as
// `[Project: <name>](project:<repo id>)` or `[Workspace: <name>](workspace:<workspace id>)`, ids
// percent-encoded, so only the id picked travels and the host resolves it against its own list.

export const PROJECT_MENTION_PREFIX = 'project:'
export const WORKSPACE_MENTION_PREFIX = 'workspace:'

export type ProjectMention =
  | { kind: 'project'; name: string; repoId: string }
  | { kind: 'workspace'; name: string; workspaceId: string }

// The name is escaped as markdown link text is, so no name can close the token early or carry an
// id of its own.
const MENTION =
  /\[(Project|Workspace): ((?:\\[\\[\]]|[^\\[\]\n])+)\]\((project|workspace):([A-Za-z0-9%._~-]+)\)/g

const escapeName = (name: string): string => name.replace(/[\\[\]]/g, '\\$&')
const unescapeName = (name: string): string => name.replace(/\\([\\[\]])/g, '$1')

// encodeURIComponent leaves `(`, `)`, `!`, `'` and `*`; a `)` would end the link early.
const encodeId = (id: string): string =>
  encodeURIComponent(id).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  )

function decodeId(encoded: string): string | null {
  try {
    const id = decodeURIComponent(encoded)
    return id.length > 0 ? id : null
  } catch {
    return null
  }
}

/** What picking a project puts in a chat's draft. */
export function projectMentionToken(repo: { id: string; displayName: string }): string {
  return `[Project: ${escapeName(repo.displayName)}](${PROJECT_MENTION_PREFIX}${encodeId(repo.id)})`
}

/** What picking one of a project's workspaces puts in a chat's draft. */
export function workspaceMentionToken(workspace: { id: string; name: string }): string {
  return `[Workspace: ${escapeName(workspace.name)}](${WORKSPACE_MENTION_PREFIX}${encodeId(workspace.id)})`
}

/** The project and workspace tokens in a message, in order, each picked id once. */
export function projectMentions(text: string): ProjectMention[] {
  const seen = new Set<string>()
  const found: ProjectMention[] = []
  for (const match of text.matchAll(MENTION)) {
    const [, label, rawName, scheme, rawId] = match
    // A label and scheme that disagree are not a token Orca wrote.
    if ((label === 'Project') !== (scheme === 'project')) {
      continue
    }
    const id = decodeId(rawId)
    if (id === null || seen.has(`${scheme}:${id}`)) {
      continue
    }
    seen.add(`${scheme}:${id}`)
    const name = unescapeName(rawName)
    found.push(
      scheme === 'project'
        ? { kind: 'project', name, repoId: id }
        : { kind: 'workspace', name, workspaceId: id }
    )
  }
  return found
}

/** `text` cut at its tokens, each kept with its exact source, repeats included. */
export function splitProjectMentions(
  text: string
): (string | (ProjectMention & { token: string }))[] {
  const parts: (string | (ProjectMention & { token: string }))[] = []
  let at = 0
  for (const match of text.matchAll(MENTION)) {
    const [token] = match
    const [mention] = projectMentions(token)
    if (!mention) {
      continue
    }
    if (match.index > at) {
      parts.push(text.slice(at, match.index))
    }
    parts.push({ ...mention, token })
    at = match.index + token.length
  }
  if (at < text.length) {
    parts.push(text.slice(at))
  }
  return parts
}
