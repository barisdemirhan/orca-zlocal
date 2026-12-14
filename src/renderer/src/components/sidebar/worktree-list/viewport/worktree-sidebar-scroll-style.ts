import type { CSSProperties } from 'react'

export const WORKTREE_SIDEBAR_SCROLL_STYLE: CSSProperties = {
  // Why: TanStack Virtual owns scroll correction; native overflow anchoring fights it and causes jumps.
  overflowAnchor: 'none'
}
