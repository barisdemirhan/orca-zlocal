import { MoreHorizontal } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { useBotHostOffline } from '@/lib/bot-host-views'
import { useBotHostLabel } from '../bots/use-bot-host-label'
import { AgentHubInboxEntryView, type AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import { AgentHubInboxFace, AgentHubInboxTime } from './AgentHubInboxParts'
import { AgentHubInboxContextMenu, AgentHubInboxMoreMenu } from './AgentHubInboxMenu'
import { agentHubInboxSenderMenu, agentHubInboxSenderMuteKey } from './agent-hub-inbox-menus'
import { useAgentHubSenderMuted } from './agent-hub-sender-mute'
import { agentHubInboxEntryGist, agentHubInboxSender } from './agent-hub-inbox-sender'
import type { AgentHubInboxRow } from './use-agent-hub-inbox-view'

/** A suggestion's flat row: who suggests what, opening onto the suggestion. */
export function AgentHubInboxSenderRow({
  row: { group, entry },
  selected,
  open,
  onToggle,
  context
}: {
  row: AgentHubInboxRow
  selected: boolean
  open: boolean
  onToggle: () => void
  context: AgentHubInboxEntryContext
}): React.JSX.Element {
  const sender = agentHubInboxSender(group, context.actions.locationOf)
  const offline = useBotHostOffline(sender.hostId)
  const host = useBotHostLabel(sender.hostId) ?? sender.hostChip
  const muted = useAgentHubSenderMuted(agentHubInboxSenderMuteKey(sender))
  const menu = agentHubInboxSenderMenu(group, sender, context, muted)
  const title =
    agentHubInboxEntryGist(entry) || translate('agentHub.inbox.openRequest', 'Open request')
  return (
    <div
      data-agent-hub-inbox-row
      data-agent-hub-sender
      data-selected={selected}
      data-offline={offline}
    >
      <AgentHubInboxContextMenu items={menu}>
        <div
          className="group/head flex min-w-0 items-center gap-1 rounded-lg data-[selected=true]:bg-foreground/[0.05]"
          data-selected={selected}
        >
          <button
            type="button"
            aria-expanded={open}
            onClick={onToggle}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left hover:bg-foreground/[0.05]"
          >
            <AgentHubInboxFace bot={sender.bot} agentType={null} kind={null} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium">
                {open ? sender.name : title}
              </span>
              <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                {open ? null : <span className="truncate">{sender.name}</span>}
                {host ? <span className="shrink-0">{host}</span> : null}
                {offline ? (
                  <span className="shrink-0">{translate('agentHub.inbox.offline', 'offline')}</span>
                ) : null}
              </span>
            </span>
            <AgentHubInboxTime since={entry.since} now={context.now} />
          </button>
          <span className="hidden group-hover/head:flex group-focus-within/head:flex has-[[data-state=open]]:flex">
            <AgentHubInboxMoreMenu
              items={menu}
              label={translate('agentHub.inbox.senderMenu', '{{name}} menu', { name: sender.name })}
            >
              <MoreHorizontal className="size-3.5" />
            </AgentHubInboxMoreMenu>
          </span>
        </div>
      </AgentHubInboxContextMenu>
      <fieldset disabled={offline} hidden={!open} className="min-w-0 border-0 py-0 pr-1 pb-1 pl-9">
        {open ? <AgentHubInboxEntryView entry={entry} context={context} /> : null}
      </fieldset>
    </div>
  )
}
