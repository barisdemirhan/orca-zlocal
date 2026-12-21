import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { toast } from 'sonner'
import { isTerminalLinkDirectActivation } from '../terminal-pane/links/gestures/terminal-link-activation'
import { isMacPlatform } from '../terminal-pane/links/terminal-link-open-hints'
import { resolveNativeChatHttpLinkRouting } from '../native-chat/links/actions/native-chat-link-target-actions'
import { nativeChatWebPeekSource } from '../native-chat/links/actions/native-chat-web-link-actions'
import { agentHubPeekUrlAction, openAgentHubPeekUrl } from './agent-hub-peek-routing'
import type { AgentHubInboxMenuItem } from './agent-hub-inbox-menus'
import type { AgentHubInboxPayload } from './agent-hub-inbox-model'

/** The workspace a card's links open from: the thread's, or the bot's home. */
export function agentHubInboxLinkWorktreeId(payload: AgentHubInboxPayload): string | null {
  switch (payload.type) {
    case 'thread':
    case 'finished':
      return payload.thread.worktree.id
    case 'request':
      return null
    case 'access':
    case 'bot-item':
    case 'connector':
    case 'suggestion':
      return payload.bot.folderWorkspaceId
  }
}

/** The web link under a pointer event, if any. */
export function agentHubInboxLinkAt(target: EventTarget | null): string | null {
  const href =
    target instanceof Element ? target.closest('a[href]')?.getAttribute('href') : undefined
  return href && /^https?:\/\//i.test(href) ? href : null
}

function peekSource(url: string, worktreeId: string, target: EventTarget | null) {
  const { sourceOwner } = resolveNativeChatHttpLinkRouting(useAppStore.getState(), worktreeId, url)
  const event = target instanceof Element ? { target } : undefined
  return nativeChatWebPeekSource(url, { worktreeId, sourceOwner }, event, true)
}

function peek(url: string, worktreeId: string, target: EventTarget | null): void {
  void openAgentHubPeekUrl(url, peekSource(url, worktreeId, target)).catch((error) =>
    toast.error(
      error instanceof Error
        ? error.message
        : translate('agentHub.peek.unavailable', 'This link could not be opened.')
    )
  )
}

/** Cmd/Ctrl-click on a card's link peeks it, as it does in a mirror. Returns true when consumed. */
export function peekAgentHubInboxLinkClick(
  event: React.MouseEvent,
  worktreeId: string | null
): boolean {
  const url = agentHubInboxLinkAt(event.target)
  if (!url || !worktreeId || event.shiftKey || !isTerminalLinkDirectActivation(event)) {
    return false
  }
  if (!agentHubPeekUrlAction(url, peekSource(url, worktreeId, event.target))) {
    return false
  }
  event.preventDefault()
  event.stopPropagation()
  peek(url, worktreeId, event.target)
  return true
}

/** The right-clicked link's rows, put ahead of the card's own. */
export function agentHubInboxLinkMenuItems(
  url: string,
  worktreeId: string | null,
  target: EventTarget | null
): AgentHubInboxMenuItem[] {
  const canPeek =
    worktreeId !== null && agentHubPeekUrlAction(url, peekSource(url, worktreeId, target)) !== null
  return [
    ...(canPeek && worktreeId
      ? [
          {
            id: 'peek-link',
            label: translate('agentHub.inbox.menu.peekLink', 'Peek link'),
            keys: isMacPlatform() ? '⌘ Click' : 'Ctrl Click',
            onSelect: () => peek(url, worktreeId, target)
          }
        ]
      : []),
    {
      id: 'copy-link',
      label: translate('agentHub.inbox.menu.copyLink', 'Copy link'),
      onSelect: () => void window.api.ui.writeClipboardText(url)
    }
  ]
}
