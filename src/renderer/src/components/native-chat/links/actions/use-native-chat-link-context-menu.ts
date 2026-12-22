import { useContext, useEffect, type RefObject } from 'react'
import type { LinkActionRequest } from '@/components/link-actions/link-action-request'
import { routeNativeChatHref } from '../../../../../../shared/native-chat/file-access/native-chat-href-routing'
import { useAppStore } from '../../../../store/index'
import type { NativeChatFileLinkContext } from './native-chat-file-link-context'
import { resolveNativeChatHttpLinkRouting } from './native-chat-link-target-actions'
import { nativeChatWebLinkActions, nativeChatWebPeekSource } from './native-chat-web-link-actions'
import { NativeChatPresentationContext } from '../../native-chat-presentation-context'
import type { NativeChatWebLinkSourceResolver } from './use-native-chat-link-actions'

/** Right-clicking a web link shows its action popover (Peek, copy, destinations) whatever the
 *  plain-click setting is, so Peek stays one gesture away. */
export function useNativeChatLinkContextMenu(
  context: NativeChatFileLinkContext | null,
  rootRef: RefObject<HTMLElement | null>,
  request: (request: LinkActionRequest) => void,
  resolveWebLinkSource?: NativeChatWebLinkSourceResolver
): void {
  const orb = useContext(NativeChatPresentationContext) === 'orb'
  useEffect(() => {
    const root = rootRef.current
    if (!root || !context) {
      return
    }
    const onContextMenu = (event: MouseEvent): void => {
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(anchor instanceof HTMLElement) || !root.contains(anchor)) {
        return
      }
      const route = routeNativeChatHref(anchor.getAttribute('href') ?? undefined)
      if (route.kind !== 'web' || !/^https?:/i.test(route.url)) {
        return
      }
      const state = useAppStore.getState()
      const source = resolveWebLinkSource?.(state) ?? context
      const routing = resolveNativeChatHttpLinkRouting(state, source.worktreeId, route.url)
      event.preventDefault()
      event.stopPropagation()
      request({
        anchorX: event.clientX,
        anchorY: event.clientY,
        destination: route.url,
        kind: 'url',
        restoreFocus: () => (anchor.isConnected ? anchor : root).focus({ preventScroll: true }),
        ...nativeChatWebLinkActions(route.url, {
          worktreeId: source.worktreeId,
          sourceTabId: source.sourceTabId,
          openWebInOwnerWindow: source.openWebInOwnerWindow,
          ...routing,
          peekSource: nativeChatWebPeekSource(
            route.url,
            {
              worktreeId: source.worktreeId,
              sourceTabId: source.sourceTabId,
              sourceOwner: routing.sourceOwner
            },
            event,
            orb
          )
        })
      })
    }
    root.addEventListener('contextmenu', onContextMenu)
    return () => root.removeEventListener('contextmenu', onContextMenu)
  }, [context, rootRef, request, resolveWebLinkSource, orb])
}
