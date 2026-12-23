import { useCallback, useContext } from 'react'
import { useAppStore } from '@/store'
import { appStoreActions } from '@/store/actions'
import { isSameRepoRow } from '@/store/repos/repo-host-identity'
import { projectGroupHeaderTabOrders } from '@/store/project-groups/project-group-header-mutations'
import type { ProjectGroup } from '../../../../../../shared/project/groups/project-group-types'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { ExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import type { ProjectGroupTabOrderUpdate } from './project-group-header-drop'
import { ProjectOrderPreview } from './sidebar-project-order'

export function useProjectGroupHeaderCommits(args: {
  projectGroups: readonly ProjectGroup[]
  projectGroupOwnerHostIdByGroupId: ReadonlyMap<string, ExecutionHostId | null>
  onScrollIntent: () => void
}) {
  const { projectGroups, projectGroupOwnerHostIdByGroupId, onScrollIntent } = args
  const preview = useContext(ProjectOrderPreview)
  const commitProjectGroupHeaderOrder = useCallback(
    (updates: readonly ProjectGroupTabOrderUpdate[]) => {
      onScrollIntent()
      const orders = updates.flatMap(({ groupId, tabOrder }) =>
        projectGroupHeaderTabOrders(projectGroups, {
          groupId,
          tabOrder,
          ownerHostId: projectGroupOwnerHostIdByGroupId.get(groupId)
        })
      )
      const ranks = new Map(orders.map((order) => [order.groupId, order]))
      preview({ kind: 'group', ranks }, async () => {
        const results = await Promise.allSettled(
          orders.map(({ groupId, tabOrder, ownerHostId }) =>
            appStoreActions.updateProjectGroup(
              groupId,
              { tabOrder },
              { hostId: ownerHostId ?? undefined }
            )
          )
        )
        return results.every((result) => result.status === 'fulfilled' && result.value)
      })
    },
    [projectGroupOwnerHostIdByGroupId, projectGroups, onScrollIntent, preview]
  )
  const commitMoveToProjectGroup = useCallback(
    (project: Repo, groupId: string) => {
      const liveProject = useAppStore.getState().repos.find((repo) => isSameRepoRow(repo, project))
      if (liveProject) {
        onScrollIntent()
        void appStoreActions.moveProjectToGroup(liveProject, groupId)
      }
    },
    [onScrollIntent]
  )
  return { commitProjectGroupHeaderOrder, commitMoveToProjectGroup }
}
