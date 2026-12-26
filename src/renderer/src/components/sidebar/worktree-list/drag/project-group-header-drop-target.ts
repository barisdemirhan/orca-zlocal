import type {
  ProjectHeaderDragSession,
  ProjectHeaderGroupDrop,
  RepoDragState
} from './project-header-drag-contract'
import { computeProjectHeaderDropPreview } from './project-header-drop'

/** The group header under the pointer that a dragged project can join, if any. */
export function findProjectGroupHeaderDropTarget(args: {
  container: Pick<HTMLElement, 'querySelectorAll'>
  pointerY: number
  ownHeaderId: string | null
}): string | null {
  for (const element of args.container.querySelectorAll<HTMLElement>(
    '[data-project-group-drop-id]'
  )) {
    const { top, bottom } = element.getBoundingClientRect()
    if (args.pointerY >= top && args.pointerY < bottom) {
      const groupId = element.getAttribute('data-project-group-drop-id')
      // Why: over its own header a project just keeps reordering among its siblings.
      return groupId === args.ownHeaderId ? null : groupId
    }
  }
  return null
}

export type ProjectHeaderPointerDrop = Omit<RepoDragState, 'draggingRepoId'>

/** What releasing a dragged project here would do: join a group header, or take a slot among siblings. */
export function computeProjectHeaderPointerDrop(args: {
  session: Pick<
    ProjectHeaderDragSession,
    'ownProjectGroupHeaderId' | 'headerRects' | 'sidebarRepoHeaderIds'
  >
  container: HTMLElement
  pointerY: number
  groupDrop: Pick<ProjectHeaderGroupDrop, 'canReorder' | 'canDropOnProjectGroupHeaders'>
}): ProjectHeaderPointerDrop | null {
  const { session, container, pointerY, groupDrop } = args
  const dropProjectGroupId = groupDrop.canDropOnProjectGroupHeaders
    ? findProjectGroupHeaderDropTarget({
        container,
        pointerY,
        ownHeaderId: session.ownProjectGroupHeaderId
      })
    : null
  if (dropProjectGroupId || !groupDrop.canReorder) {
    return { dropIndex: null, dropIndicatorY: null, dropProjectGroupId }
  }
  const preview = computeProjectHeaderDropPreview({
    pointerY,
    containerTop: container.getBoundingClientRect().top,
    scrollTop: container.scrollTop,
    rects: session.headerRects,
    sidebarRepoHeaderIds: session.sidebarRepoHeaderIds,
    contentBottom: container.scrollHeight
  })
  return preview && { ...preview, dropProjectGroupId: null }
}
