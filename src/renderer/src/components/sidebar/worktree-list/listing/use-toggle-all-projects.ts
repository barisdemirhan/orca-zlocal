import { useCallback, useRef } from 'react'
import { useAppStore } from '@/store'
import { cancelPendingProjectsReveal } from '../navigation/pending-reveal-inputs'
import type { ProjectGroup } from '../../../../../../shared/project/groups/project-group-types'
import {
  areAllProjectsCollapsed,
  setAllProjectsCollapsed,
  withMergedProjectGroupCollapseKeys
} from './project-collapse-all'

// The button, shortcut and Alt-click share this handler, so each records the viewport's section-toggle anchor.
export function useToggleAllProjects(
  projectCollapseKeys: readonly string[],
  effectiveCollapsedGroups: ReadonlySet<string>,
  projectGroups: readonly ProjectGroup[]
) {
  const allProjectsCollapsed = areAllProjectsCollapsed(
    projectCollapseKeys,
    effectiveCollapsedGroups
  )
  const recordSectionToggleScrollAnchorRef = useRef<() => void>(null)
  const handleToggleAllProjects = useCallback(() => {
    const state = useAppStore.getState()
    void state.recordFeatureInteraction('projects-collapse-all')
    recordSectionToggleScrollAnchorRef.current?.()
    // Direction follows what is displayed, which may differ from stored state while a picker forces sections open.
    const collapse = !allProjectsCollapsed
    if (collapse) {
      cancelPendingProjectsReveal()
    }
    state.setCollapsedGroups(
      setAllProjectsCollapsed(
        state.collapsedGroups,
        withMergedProjectGroupCollapseKeys(projectGroups, projectCollapseKeys),
        collapse
      )
    )
  }, [allProjectsCollapsed, projectCollapseKeys, projectGroups])
  return { allProjectsCollapsed, handleToggleAllProjects, recordSectionToggleScrollAnchorRef }
}
