import {
  requestVirtualizedScrollAnchorRecord,
  supersedeVirtualizedScrollAnchorRestore
} from '@/lib/list-interaction/virtualized-scrolling/requestVirtualizedScrollAnchorRecord'
import { measureRootProjectHeaderDragRects } from './root-project-header-drop'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { measureProjectHeaderDragRects } from './project-header-drop'
import { commitProjectHeaderDragDrop } from './project-header-drag-commit'
import {
  computeProjectHeaderPointerDrop,
  type ProjectHeaderPointerDrop
} from './project-group-header-drop-target'
import {
  INITIAL_REPO_DRAG_STATE,
  isSameRepoDragState,
  PROJECT_HEADER_DRAG_THRESHOLD_PX,
  type ProjectHeaderDragSession,
  type RepoDragState,
  type RepoHeaderDragController,
  type UseRepoHeaderDragArgs
} from './project-header-drag-contract'
import { createProjectHeaderDragSession } from './project-header-drag-start'
import { getWorktreeSidebarDragAutoscroll } from './worktree-sidebar-drag-autoscroll'
import { attachDragPointerWindowListeners } from './drag-pointer-listeners'
import { swallowNextClickOnDragHandle } from './header-drag-click-swallow'
import { useHeaderDragBodyCursor } from './header-drag-body-cursor'
import type { WindowDrop } from '@/lib/workspace/ownership/window-drop-answer'
import { headerScrollPoint, useHeaderDropHighlight } from './header-drop-highlight'
import { projectWindowDrop } from './sidebar-window-drop'
import type { Repo } from '../../../../../../shared/repository/repo-types'

// Virtualized rows can unmount during drag; pointer events and cached header geometry avoid stale drop targets.

export function useRepoHeaderDrag({
  canReorder,
  orderedRepoIds,
  sidebarRepoHeaderIdsByBucket,
  repoById,
  getLiveRepos,
  usesProjectGroupOrdering,
  groupDrop,
  onCommitRepoOrder,
  onCommitProjectGroupOrder,
  rootProjectHeaderKeys,
  onCommitRootProjectOrder,
  getScrollContainer
}: UseRepoHeaderDragArgs): RepoHeaderDragController {
  const [state, setState] = useState<RepoDragState>(INITIAL_REPO_DRAG_STATE)
  const [sessionArmed, setSessionArmed] = useState(false)
  const latestDropIndexRef = useRef<number | null>(null)
  latestDropIndexRef.current = state.dropIndex
  const latestDropGroupIdRef = useRef<string | null>(null)
  latestDropGroupIdRef.current = state.dropProjectGroupId
  const groupDropRef = useRef(groupDrop)
  groupDropRef.current = groupDrop
  const canReorderRef = useRef(canReorder)
  const orderedIdsRef = useRef(orderedRepoIds)
  orderedIdsRef.current = orderedRepoIds
  const sidebarRepoHeaderIdsByBucketRef = useRef(sidebarRepoHeaderIdsByBucket)
  sidebarRepoHeaderIdsByBucketRef.current = sidebarRepoHeaderIdsByBucket
  const repoByIdRef = useRef(repoById)
  repoByIdRef.current = repoById
  const usesProjectGroupOrderingRef = useRef(usesProjectGroupOrdering)
  usesProjectGroupOrderingRef.current = usesProjectGroupOrdering
  const onCommitRepoOrderRef = useRef(onCommitRepoOrder)
  onCommitRepoOrderRef.current = onCommitRepoOrder
  // Read once: callers pass a stable store reader.
  const getLiveReposRef = useRef(getLiveRepos)
  const onCommitProjectGroupOrderRef = useRef(onCommitProjectGroupOrder)
  onCommitProjectGroupOrderRef.current = onCommitProjectGroupOrder
  const rootDragRef = useRef({ rootProjectHeaderKeys, onCommitRootProjectOrder })
  useLayoutEffect(() => {
    canReorderRef.current = canReorder
    rootDragRef.current = { rootProjectHeaderKeys, onCommitRootProjectOrder }
  }, [canReorder, rootProjectHeaderKeys, onCommitRootProjectOrder])
  const getContainerRef = useRef(getScrollContainer)
  getContainerRef.current = getScrollContainer
  const autoscrollLastFrameTimeRef = useRef<number | null>(null)
  const autoscrollFrameIdRef = useRef<number | null>(null)
  const dragSessionRef = useRef<ProjectHeaderDragSession | null>(null)
  const dropHighlight = useHeaderDropHighlight()
  const clickSwallowTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const refreshHeaderRects = useCallback(() => {
    const container = getContainerRef.current()
    const session = dragSessionRef.current
    if (!container || !session) {
      return []
    }
    const rects = session.rootProjectHeaderKeys
      ? measureRootProjectHeaderDragRects(
          container,
          session.rootProjectHeaderKeys,
          session.rootProjectHeaderHostId
        ).map((rect) => ({ ...rect, repoId: rect.key }))
      : measureProjectHeaderDragRects(container, session.bucketKey)
    session.headerRects = rects
    return rects
  }, [])

  const computeDrop = useCallback((pointerY: number): ProjectHeaderPointerDrop | null => {
    const session = dragSessionRef.current
    const container = getContainerRef.current()
    if (!session || !container) {
      return null
    }
    return computeProjectHeaderPointerDrop({
      session,
      container,
      pointerY,
      groupDrop: groupDropRef.current
    })
  }, [])

  const applyDrop = useCallback((repoId: string, drop: ProjectHeaderPointerDrop | null) => {
    latestDropIndexRef.current = drop?.dropIndex ?? null
    latestDropGroupIdRef.current = drop?.dropProjectGroupId ?? null
    const nextState: RepoDragState = { ...INITIAL_REPO_DRAG_STATE, ...drop, draggingRepoId: repoId }
    setState((prev) => (isSameRepoDragState(prev, nextState) ? prev : nextState))
  }, [])

  const cancelAutoscroll = useCallback(() => {
    if (autoscrollFrameIdRef.current !== null) {
      window.cancelAnimationFrame(autoscrollFrameIdRef.current)
      autoscrollFrameIdRef.current = null
    }
    autoscrollLastFrameTimeRef.current = null
  }, [])

  const endDrag = useCallback(
    (commit: boolean, windowDrop?: WindowDrop) => {
      dropHighlight.clear(windowDrop)
      cancelAutoscroll()
      const session = dragSessionRef.current
      if (!session) {
        setState(INITIAL_REPO_DRAG_STATE)
        setSessionArmed(false)
        return
      }
      try {
        session.handleEl.releasePointerCapture(session.pointerId)
      } catch {
        // Pointer cancellation or unmount may already have released capture.
      }
      if (session.promoted) {
        clickSwallowTimeoutRef.current = swallowNextClickOnDragHandle(session.handleEl)
      }
      const committed = commit && session.promoted
      const sidebarDropIndex = committed ? latestDropIndexRef.current : null
      const dropProjectGroupId = committed ? latestDropGroupIdRef.current : null
      dragSessionRef.current = null
      setState(INITIAL_REPO_DRAG_STATE)
      setSessionArmed(false)
      if (dropProjectGroupId) {
        groupDropRef.current.onCommitMoveToProjectGroup(session.repo, dropProjectGroupId)
        return
      }
      if (sidebarDropIndex === null) {
        return
      }
      commitProjectHeaderDragDrop({
        session,
        sidebarDropIndex,
        onCommitRootProjectOrder: rootDragRef.current.onCommitRootProjectOrder,
        orderedRepoIds: orderedIdsRef.current,
        repoById: repoByIdRef.current,
        liveRepos: getLiveReposRef.current(),
        usesProjectGroupOrdering: usesProjectGroupOrderingRef.current,
        projectGroups: groupDropRef.current.projectGroups,
        onCommitRepoOrder: onCommitRepoOrderRef.current,
        onCommitProjectGroupOrder: onCommitProjectGroupOrderRef.current
      })
    },
    [cancelAutoscroll, dropHighlight]
  )

  const runAutoscrollFrame = useCallback(
    function runFrame(frameTime: number) {
      autoscrollFrameIdRef.current = null
      const session = dragSessionRef.current
      const container = getContainerRef.current()
      if (!session?.promoted || !container) {
        cancelAutoscroll()
        return
      }

      const previousFrameTime = autoscrollLastFrameTimeRef.current ?? frameTime
      autoscrollLastFrameTimeRef.current = frameTime
      const autoscroll = getWorktreeSidebarDragAutoscroll({
        point: headerScrollPoint(session.latestPoint),
        startY: session.startY,
        containerRect: container.getBoundingClientRect(),
        scrollTop: container.scrollTop,
        scrollHeight: container.scrollHeight,
        clientHeight: container.clientHeight,
        elapsedMs: frameTime - previousFrameTime
      })
      if (autoscroll) {
        supersedeVirtualizedScrollAnchorRestore(container, autoscroll.scrollTop)
        container.scrollTop = autoscroll.scrollTop
        requestVirtualizedScrollAnchorRecord(container)
        refreshHeaderRects()
      }

      applyDrop(session.repo.id, computeDrop(session.latestPoint.clientY))

      autoscrollFrameIdRef.current = window.requestAnimationFrame(runFrame)
    },
    [applyDrop, cancelAutoscroll, computeDrop, refreshHeaderRects]
  )

  const ensureAutoscroll = useCallback(() => {
    if (autoscrollFrameIdRef.current !== null) {
      return
    }
    autoscrollLastFrameTimeRef.current = null
    autoscrollFrameIdRef.current = window.requestAnimationFrame(runAutoscrollFrame)
  }, [runAutoscrollFrame])

  useEffect(() => {
    if (!sessionArmed) {
      return
    }
    const detachListeners = attachDragPointerWindowListeners({
      getSession: () => dragSessionRef.current,
      onMove: (session, e) => {
        session.latestPoint = e
        if (!session.promoted) {
          const dx = e.clientX - session.startX
          const dy = e.clientY - session.startY
          if (
            dx * dx + dy * dy <
            PROJECT_HEADER_DRAG_THRESHOLD_PX * PROJECT_HEADER_DRAG_THRESHOLD_PX
          ) {
            return
          }
          session.promoted = true
          // Virtualization may detach headers; global listeners keep dragging alive without capture.
          if (session.handleEl.isConnected) {
            try {
              session.handleEl.setPointerCapture(session.pointerId)
            } catch {}
          }
          refreshHeaderRects()
          setState({ ...INITIAL_REPO_DRAG_STATE, draggingRepoId: session.repo.id })
        }
        dropHighlight.update(e, projectWindowDrop.getWindowDropSource(session.repo), session)
        if (!canReorderRef.current && !groupDropRef.current.canDropOnProjectGroupHeaders) {
          return
        }
        refreshHeaderRects()
        applyDrop(session.repo.id, computeDrop(e.clientY))
        ensureAutoscroll()
      },
      onEnd: (commit, event) => {
        const session = dragSessionRef.current
        const moved =
          commit && session?.promoted && projectWindowDrop.onWindowDrop(event, session.repo)
        endDrag(commit && !moved, moved || undefined)
      },
      onCancel: () => endDrag(false),
      onWait: cancelAutoscroll
    })
    return () => {
      detachListeners()
      cancelAutoscroll()
      if (clickSwallowTimeoutRef.current !== null) {
        clearTimeout(clickSwallowTimeoutRef.current)
        clickSwallowTimeoutRef.current = null
      }
    }
  }, [
    applyDrop,
    cancelAutoscroll,
    computeDrop,
    dropHighlight,
    endDrag,
    ensureAutoscroll,
    refreshHeaderRects,
    sessionArmed
  ])

  useHeaderDragBodyCursor(state.draggingRepoId !== null)

  const onHandlePointerDown = useCallback((event: React.PointerEvent<HTMLElement>, repo: Repo) => {
    const session = createProjectHeaderDragSession({
      event,
      repo,
      canReorder: canReorderRef.current,
      rootProjectHeaderKeys: rootDragRef.current.rootProjectHeaderKeys,
      sidebarRepoHeaderIdsByBucket: sidebarRepoHeaderIdsByBucketRef.current,
      groupDrop: groupDropRef.current,
      getScrollContainer: getContainerRef.current
    })
    if (!session) {
      return
    }
    dragSessionRef.current = session
    setSessionArmed(true)
  }, [])

  return { state, onHandlePointerDown }
}
