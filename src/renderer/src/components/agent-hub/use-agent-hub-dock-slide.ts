import { useRef, useState } from 'react'
import type { AgentHubDockPosition } from '../../../../shared/agent-hub-settings'
import {
  agentHubDockNudgeOffset,
  agentHubDockSlideOffset,
  isHorizontalAgentHubDock
} from './agent-hub-dock-geometry'

const NUDGE = 0.02

/** Slides the dock along its own edge from the grip: pointer drag, or arrows and Home. */
export function useAgentHubDockSlide(
  position: AgentHubDockPosition,
  viewport: { width: number; height: number },
  onMove: (position: AgentHubDockPosition) => void
): {
  /** The offset to draw while dragging; null at rest. */
  liveOffset: number | null
  gripProps: React.ComponentProps<'button'>
} {
  const { edge, offset } = position
  const horizontal = isHorizontalAgentHubDock(edge)
  const [liveOffset, setLiveOffset] = useState<number | null>(null)
  const startRef = useRef<{ grab: number; offset: number } | null>(null)
  const liveRef = useRef<number | null>(null)
  const axis = (event: React.PointerEvent): number => (horizontal ? event.clientX : event.clientY)

  const end = (event: React.PointerEvent<HTMLButtonElement>, save: boolean): void => {
    if (!startRef.current) {
      return
    }
    startRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    const final = liveRef.current
    liveRef.current = null
    setLiveOffset(null)
    if (save && final !== null) {
      onMove({ edge, offset: final })
    }
  }

  const gripProps: React.ComponentProps<'button'> = {
    onPointerDown: (event) => {
      if (event.button !== 0) {
        return
      }
      event.currentTarget.setPointerCapture(event.pointerId)
      startRef.current = { grab: axis(event), offset }
    },
    onPointerMove: (event) => {
      const start = startRef.current
      if (!start) {
        return
      }
      const next = agentHubDockSlideOffset(
        edge,
        start.offset,
        start.grab,
        axis(event),
        horizontal ? viewport.width : viewport.height
      )
      liveRef.current = next
      setLiveOffset(next)
    },
    onPointerUp: (event) => end(event, true),
    onPointerCancel: (event) => end(event, false),
    onKeyDown: (event) => {
      const [less, more] = horizontal ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
      const next =
        event.key === 'Home'
          ? 0.5
          : event.key === less
            ? agentHubDockNudgeOffset(edge, offset, -NUDGE)
            : event.key === more
              ? agentHubDockNudgeOffset(edge, offset, NUDGE)
              : null
      if (next !== null) {
        event.preventDefault()
        onMove({ edge, offset: next })
      }
    }
  }
  return { liveOffset, gripProps }
}
