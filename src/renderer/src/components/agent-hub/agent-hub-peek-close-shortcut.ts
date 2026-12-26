type PeekTabCloser = (sourceId?: string | null) => boolean

let closeTab: PeekTabCloser | null = null

/** Set while Peek is open. Why a slot: the app shell asks at boot, and must not load Peek for it. */
export function setAgentHubPeekTabCloser(closer: PeekTabCloser | null): void {
  closeTab = closer
}

/** Whether Peek took the close-tab chord; `sourceId` is the page main took it from. */
export function offerAgentHubPeekCloseShortcut(sourceId?: string | null): boolean {
  return closeTab?.(sourceId) ?? false
}
