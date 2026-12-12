// How a picked project or workspace reads in a pill or a sent message, from what the store knows now.
import { useShallow } from 'zustand/react/shallow'
import { useAppStore } from '@/store'
import { useBotHostLabels } from '@/components/bots/use-bot-host-label'
import { useTranslate } from '@/i18n/use-translate'
import { getRepoExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { folderWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'
import { splitWorktreeId } from '../../../../../shared/worktree/id'
import { chatRepoId } from './native-chat-mention-projects-store'

export function useProjectMentionFace(
  kind: 'project' | 'workspace',
  id: string,
  name: string
): { label: string; spoken: string; host: string | undefined } {
  const t = useTranslate()
  const { projectName, hostId } = useAppStore(
    useShallow((state) => {
      const repoId =
        kind === 'project'
          ? id
          : chatRepoId(state, splitWorktreeId(id) ? id : folderWorkspaceKey(id))
      const repo = state.repos.find((entry) => entry.id === repoId)
      return {
        projectName: repo?.displayName,
        hostId: repo ? getRepoExecutionHostId(repo) : undefined
      }
    })
  )
  const host = useBotHostLabels(hostId ? [hostId] : [])
  const label =
    kind === 'project'
      ? (projectName ?? name)
      : projectName && projectName !== name
        ? `${projectName} · ${name}`
        : name
  return {
    label,
    spoken:
      kind === 'project'
        ? t('components.native-chat.composer.mentionedProject', 'Mentioned project: {{name}}', {
            name: label
          })
        : t('components.native-chat.composer.mentionedWorkspace', 'Mentioned workspace: {{name}}', {
            name: label
          }),
    host: hostId ? host.get(hostId) : undefined
  }
}
