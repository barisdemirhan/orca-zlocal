import { useState } from 'react'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { AgentHubInboxMenuItem } from './agent-hub-inbox-menus'
import {
  agentHubInboxLinkAt,
  agentHubInboxLinkMenuItems,
  peekAgentHubInboxLinkClick
} from './agent-hub-inbox-link-peek'

/** Right click opens the items under the pointer, led by a link's own rows when one is under it;
 *  `linkWorktreeId` is where the card's links peek from (Cmd/Ctrl-click peeks too). */
export function AgentHubInboxContextMenu({
  items,
  linkWorktreeId = null,
  children
}: {
  items: readonly AgentHubInboxMenuItem[]
  linkWorktreeId?: string | null
  children: React.ReactNode
}): React.JSX.Element {
  const [link, setLink] = useState<{ url: string; target: EventTarget } | null>(null)
  const shown = link
    ? [
        ...agentHubInboxLinkMenuItems(link.url, linkWorktreeId, link.target),
        ...items.map((item, index) => (index === 0 ? { ...item, separatorBefore: true } : item))
      ]
    : items
  return (
    <ContextMenu>
      <ContextMenuTrigger
        asChild
        onContextMenu={(event) => {
          const url = agentHubInboxLinkAt(event.target)
          setLink(url ? { url, target: event.target } : null)
        }}
        onClickCapture={(event) => {
          peekAgentHubInboxLinkClick(event, linkWorktreeId)
        }}
      >
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent>
        {shown.map((item) => (
          <div key={item.id}>
            {item.separatorBefore ? <ContextMenuSeparator /> : null}
            <ContextMenuItem onSelect={item.onSelect}>
              {item.label}
              {item.keys ? <ContextMenuShortcut>{item.keys}</ContextMenuShortcut> : null}
            </ContextMenuItem>
          </div>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  )
}

/** The "⋯" button that appears on hover. */
export function AgentHubInboxMoreMenu({
  items,
  label,
  children
}: {
  items: readonly AgentHubInboxMenuItem[]
  label: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <DropdownMenu>
      <Tooltip>
        {/* Why: the outer trigger's data-state wins; rows keep this button shown only while it reads "open". */}
        <DropdownMenuTrigger asChild>
          <TooltipTrigger asChild>
            <button
              type="button"
              tabIndex={-1}
              aria-label={label}
              className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground data-[state=open]:bg-foreground/[0.08] data-[state=open]:text-foreground"
            >
              {children}
            </button>
          </TooltipTrigger>
        </DropdownMenuTrigger>
        <TooltipContent side="top" sideOffset={4}>
          {label}
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        {items.map((item) => (
          <div key={item.id}>
            {item.separatorBefore ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem onSelect={item.onSelect}>
              {item.label}
              {item.keys ? <DropdownMenuShortcut>{item.keys}</DropdownMenuShortcut> : null}
            </DropdownMenuItem>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
