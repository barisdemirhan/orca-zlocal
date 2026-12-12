// The contents of a project's or workspace's `@` row, and the mark it shares with the drill.
import { Folder, GitBranch } from 'lucide-react'
import { BotMentionHostText } from '@/components/bots/BotMentionHostBadge'
import { RepoMarkView, useRepoMarkAppearance } from '@/components/repo/RepoMark'
import { Badge } from '@/components/ui/badge'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import type { NativeChatRoomMemberMatch } from '../../../../../shared/native-chat/input/native-chat-room-mentions'
import { Highlighted } from '../NativeChatMentionOption'
import type { NativeChatProjectMentions } from './native-chat-project-mentions-context'
import {
  projectRowValue,
  workspaceRowValue,
  type MentionProject,
  type MentionWorkspace
} from './project-mention-list'

/** A project's folder in its own color, as the sidebar tints it. */
export function NativeChatProjectMark({ repoId }: { repoId: string }): React.JSX.Element {
  const repo = useAppStore((state) => state.repos.find((entry) => entry.id === repoId))
  const appearance = useRepoMarkAppearance(
    repo ?? { id: repoId, displayName: '', badgeColor: '', addedAt: 0 }
  )
  return (
    <RepoMarkView
      appearance={{ color: appearance.color, icon: { type: 'lucide', name: 'Folder' } }}
    />
  )
}

export function NativeChatWorkspaceIcon({
  workspace
}: {
  workspace: MentionWorkspace
}): React.JSX.Element {
  const Icon = workspace.branch ? GitBranch : Folder
  return (
    <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">
      <Icon className="size-3.5 text-muted-foreground" />
    </span>
  )
}

const tagClass = 'shrink-0 text-xs text-muted-foreground'

/** `recent` rows say what they are; listed ones say how many workspaces they hold. */
export function NativeChatProjectMentionRow({
  value,
  view,
  match,
  recent,
  drillLabel
}: {
  value: string
  view: NativeChatProjectMentions
  match: NativeChatRoomMemberMatch | undefined
  recent: boolean
  /** Holds the place of the drill button laid over the row. */
  drillLabel: string | null
}): React.JSX.Element | null {
  const t = useTranslate()
  let project: MentionProject | undefined
  let workspace: MentionWorkspace | undefined
  for (const entry of view.projects) {
    workspace = entry.workspaces.find((item) => workspaceRowValue(item.id) === value)
    if (workspace || projectRowValue(entry.repoId) === value) {
      project = entry
      break
    }
  }
  if (!project) {
    return null
  }
  const host = view.hostLabels.get(project.hostId)
  const count = project.workspaces.length
  return (
    <>
      {workspace ? (
        <NativeChatWorkspaceIcon workspace={workspace} />
      ) : (
        <NativeChatProjectMark repoId={project.repoId} />
      )}
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <span className="min-w-0 truncate">
          <Highlighted text={workspace?.name ?? project.name} hits={match?.nameHits} />
        </span>
        {host ? <BotMentionHostText label={host} /> : null}
        {recent ? (
          <span className={tagClass}>
            {workspace
              ? t('components.native-chat.composer.workspaceTag', 'workspace')
              : t('components.native-chat.composer.projectTag', 'project')}
          </span>
        ) : null}
        {!recent && project.repoId === view.chatRepoId ? (
          <Badge variant="outline" className="shrink-0 text-2xs font-normal text-muted-foreground">
            {t('components.native-chat.composer.thisChat', 'this chat')}
          </Badge>
        ) : null}
        {!recent && project.folder ? (
          <span className={tagClass}>
            {t('components.native-chat.composer.folderTag', 'folder')}
          </span>
        ) : null}
      </span>
      {drillLabel ? (
        <span aria-hidden className="invisible flex shrink-0 gap-0.5 text-xs">
          {drillLabel}
          <span className="w-3" />
        </span>
      ) : !recent && count > 0 ? (
        <span className={tagClass}>
          {t('components.native-chat.composer.workspaceCount', '{{count}} workspaces', {
            count,
            defaultValue_one: '{{count}} workspace'
          })}
        </span>
      ) : null}
    </>
  )
}
