import { ArrowUpRight, Check, Clock, MoreHorizontal, Reply } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { Button } from '@/components/ui/button'
import { AgentHubInboxMoreMenu } from './AgentHubInboxMenu'
import { HubRowAction } from './AgentHubRowActions'
import type { AgentHubInboxMenuItem } from './agent-hub-inbox-menus'

export function TextAction({
  disabled,
  onClick,
  children
}: {
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      // Why: the panel owns the keys, so a click must not take its focus.
      tabIndex={-1}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="text-muted-foreground"
    >
      {children}
    </Button>
  )
}

/** A row's actions, shown in place of its age on hover and on the selected row. */
export function AgentHubInboxRowActions({
  onOpen,
  onReply,
  onLater,
  onMarkRead,
  more
}: {
  onOpen: (() => void) | null
  onReply: (() => void) | null
  onLater?: () => void
  onMarkRead?: () => void
  more?: readonly AgentHubInboxMenuItem[]
}): React.JSX.Element {
  return (
    <>
      {onOpen ? (
        <TextAction onClick={onOpen}>
          <ArrowUpRight />
          {translate('agentHub.inbox.open', 'Open')}
        </TextAction>
      ) : null}
      {onReply ? (
        <TextAction onClick={onReply}>
          <Reply />
          {translate('agentHub.inbox.reply', 'Reply')}
        </TextAction>
      ) : null}
      {onLater ? (
        <HubRowAction
          keys={['L']}
          label={translate('agentHub.inbox.menu.later', 'Later')}
          onClick={onLater}
        >
          <Clock className="size-3.5" />
        </HubRowAction>
      ) : null}
      {onMarkRead ? (
        <HubRowAction
          keys={['E']}
          label={translate('agentHub.inbox.markRead', 'Mark read')}
          onClick={onMarkRead}
        >
          <Check className="size-3.5" />
        </HubRowAction>
      ) : null}
      {more && more.length > 0 ? (
        <AgentHubInboxMoreMenu items={more} label={translate('agentHub.inbox.more', 'More')}>
          <MoreHorizontal className="size-3.5" />
        </AgentHubInboxMoreMenu>
      ) : null}
    </>
  )
}
