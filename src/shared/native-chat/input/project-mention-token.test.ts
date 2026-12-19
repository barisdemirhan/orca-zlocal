import { describe, expect, it } from 'vitest'
import {
  projectMentions,
  projectMentionToken,
  workspaceMentionToken
} from './project-mention-token'

describe('project mention tokens', () => {
  it('reads back the exact ids and names it wrote, whatever they hold', () => {
    const repo = { id: 'repo (1)!*', displayName: 'odd ] name [x](project:other) \\' }
    const workspace = { id: 'repo-1::/Users/me/wt/fix (a)/b c', name: 'fix/[fatura]' }
    const text = `look at ${projectMentionToken(repo)} and ${workspaceMentionToken(workspace)} now`

    expect(projectMentions(text)).toEqual([
      { kind: 'project', name: repo.displayName, repoId: repo.id },
      { kind: 'workspace', name: workspace.name, workspaceId: workspace.id }
    ])
  })

  it('ignores tokens whose label and scheme disagree, broken ids and repeats', () => {
    const token = projectMentionToken({ id: 'r1', displayName: 'api' })
    const text = `${token} ${token} [Workspace: api](project:r2) [Project: x](project:%E0%A4%A)`

    expect(projectMentions(text)).toEqual([{ kind: 'project', name: 'api', repoId: 'r1' }])
  })
})
