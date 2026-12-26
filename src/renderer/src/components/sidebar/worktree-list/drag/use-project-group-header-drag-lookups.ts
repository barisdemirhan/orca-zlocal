import { useMemo } from 'react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { isSecondaryAppWindow } from '@/lib/workspace/ownership/window-ownership-client'
import {
  getCrossHostProjectGroupMerge,
  resolveDisplayProjectGroupId
} from '../../../../../../shared/sidebar-list/sections/cross-host-project-group-merge'
import type { ProjectGroup } from '../../../../../../shared/project/groups/project-group-types'
import { getRepoExecutionHostId } from '../../../../../../shared/execution-host/execution-host'
import { getProjectGroupsInSidebarOrder } from './project-group-header-drop'
import type { WorktreeGroupBy } from '../../../../../../shared/sidebar-list/row-types'

export function useProjectGroupHeaderDragLookups(args: {
  groupBy: WorktreeGroupBy
  hasProjectGroups: boolean
  projectGroups: readonly ProjectGroup[]
  headerProjectGroups: readonly ProjectGroup[]
}) {
  const { groupBy, hasProjectGroups, projectGroups, headerProjectGroups } = args
  const repos = useAppStoreKey('repos')
  // Why: with one computer a project has no other group to reach by dragging, and a lone header must stay click-only.
  const canDropProjectsOnGroupHeaders = useMemo(
    () =>
      groupBy === 'repo' &&
      hasProjectGroups &&
      new Set([...projectGroups, ...repos].map((row) => getRepoExecutionHostId(row))).size > 1,
    [groupBy, hasProjectGroups, projectGroups, repos]
  )
  // Other windows list only some groups, but order them among all.
  const everyGroup =
    useAppStoreKey('projectGroups', (s) => (isSecondaryAppWindow() ? s : null)) ?? projectGroups
  const groupById = useMemo(() => {
    const headers = getCrossHostProjectGroupMerge(headerProjectGroups).displayGroups
    const listed = new Set(headers.map(({ id }) => resolveDisplayProjectGroupId(everyGroup, id)))
    const unlisted = getCrossHostProjectGroupMerge(everyGroup).displayGroups.filter(
      ({ id }) => !listed.has(id)
    )
    return getProjectGroupsInSidebarOrder([...headers, ...unlisted])
  }, [everyGroup, headerProjectGroups])
  return { canDropProjectsOnGroupHeaders, everyGroup, groupById }
}
