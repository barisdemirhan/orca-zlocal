import { useCallback, useContext } from 'react'
import { useAppStore } from '@/store'
import { appStoreActions } from '@/store/actions'
import { isSameRepoRow } from '@/store/repos/repo-host-identity'
import type { ProjectGroup } from '../../../../../../shared/project/groups/project-group-types'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import { getProjectGroupHeaderOrders } from './project-group-header-orders'
import { ProjectOrderPreview } from './sidebar-project-order'

export function useProjectGroupHeaderCommits(args: {
  projectGroups: readonly ProjectGroup[]
  /** One group per header, in sidebar order. */
  groupById: ReadonlyMap<string, ProjectGroup>
  onScrollIntent: () => void
}) {
  const { projectGroups, groupById, onScrollIntent } = args
  const preview = useContext(ProjectOrderPreview)
  const commitProjectGroupHeaderOrder = useCallback(
    (orderedIds: readonly string[], draggedId: string) => {
      const orders = getProjectGroupHeaderOrders({
        orderedIds,
        draggedId,
        groupById,
        projectGroups
      })
      onScrollIntent()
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
    [groupById, projectGroups, onScrollIntent, preview]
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
