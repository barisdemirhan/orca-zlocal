import {
  getRepoExecutionHostId,
  type ExecutionHostId
} from '../../../../../../shared/execution-host/execution-host'
import type { ProjectGroup } from '../../../../../../shared/project/groups/project-group-types'
import { getCrossHostProjectGroupMembers } from '../../../../../../shared/sidebar-list/sections/cross-host-project-group-merge'
import { projectGroupHeaderTabOrders } from '@/store/project-groups/project-group-header-mutations'
import { getProjectGroupTabOrderUpdates } from './project-group-header-drop'

/** The rank each group behind the moved headers gets, on every host. */
export function getProjectGroupHeaderOrders(args: {
  orderedIds: readonly string[]
  draggedId: string
  groupById: ReadonlyMap<string, ProjectGroup>
  projectGroups: readonly ProjectGroup[]
}): { groupId: string; tabOrder: number; ownerHostId?: ExecutionHostId | null }[] {
  const { orderedIds, draggedId, groupById, projectGroups } = args
  const ranks = new Map(
    getProjectGroupTabOrderUpdates(orderedIds, draggedId, groupById).map((update) => [
      update.groupId,
      update.tabOrder
    ])
  )
  // Why: a header's other hosts can be behind even when its leader is already in place.
  for (const id of orderedIds) {
    const rank = ranks.get(id) ?? groupById.get(id)?.tabOrder
    const members = getCrossHostProjectGroupMembers(projectGroups, id)
    if (rank !== undefined && members.some((member) => member.tabOrder !== rank)) {
      ranks.set(id, rank)
    }
  }
  return [...ranks].flatMap(([groupId, tabOrder]) => {
    // An id two hosts share has no single owner, so leave it unrouted rather than guess.
    const hosts = new Set(
      projectGroups.filter((group) => group.id === groupId).map(getRepoExecutionHostId)
    )
    return projectGroupHeaderTabOrders(projectGroups, {
      groupId,
      tabOrder,
      ownerHostId: hosts.size === 1 ? [...hosts][0] : null
    })
  })
}
