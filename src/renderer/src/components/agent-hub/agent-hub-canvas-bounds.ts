import { create } from 'zustand'

type CanvasBounds = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>

export const useAgentHubCanvasBounds = create<CanvasBounds | null>(() => null)

/** Share the rendered canvas edges with mirrors, including while a sidebar drag is in flight. */
export function observeAgentHubCanvasBounds(canvas: HTMLElement | null): (() => void) | undefined {
  if (!canvas) {
    return
  }
  const measure = (): void => {
    const { left, right, top, bottom } = canvas.getBoundingClientRect()
    const previous = useAgentHubCanvasBounds.getState()
    if (
      !previous ||
      left !== previous.left ||
      right !== previous.right ||
      top !== previous.top ||
      bottom !== previous.bottom
    ) {
      useAgentHubCanvasBounds.setState({ left, right, top, bottom }, true)
    }
  }
  measure()
  const observer = new ResizeObserver(measure)
  observer.observe(canvas)
  window.addEventListener('resize', measure)
  return () => {
    observer.disconnect()
    window.removeEventListener('resize', measure)
    useAgentHubCanvasBounds.setState(null, true)
  }
}
