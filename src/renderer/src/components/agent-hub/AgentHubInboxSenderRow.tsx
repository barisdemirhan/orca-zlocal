import { MoreHorizontal } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { useBotHostOffline } from '@/lib/bot-host-views'
import { useBotHostLabel } from '../bots/use-bot-host-label'
import type { AgentHubCardControl } from './AgentHubAttentionCard'
import { AgentHubInboxAskLine } from './AgentHubInboxAskLine'
import { AgentHubInboxEntryView, type AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import { AgentHubInboxFace, AgentHubInboxTime } from './AgentHubInboxParts'
import { AgentHubInboxResultsLine } from './AgentHubInboxResultLines'
import { AgentHubInboxContextMenu, AgentHubInboxMoreMenu } from './AgentHubInboxMenu'
import {
  agentHubInboxAskMenu,
  agentHubInboxSenderMenu,
  agentHubInboxSenderMuteKey
} from './agent-hub-inbox-menus'
import { useAgentHubSenderMuted } from './agent-hub-sender-mute'
import { agentHubInboxEntryGist, agentHubInboxSender } from './agent-hub-inbox-sender'
import type { AgentHubInboxRow } from './use-agent-hub-inbox-view'

export function AgentHubInboxSenderRow({
  row: { group, entry },
  selected,
  open,
  onToggle,
  context,
  controlRef
}: {
  row: AgentHubInboxRow
  selected: boolean
  open: boolean
  onToggle: () => void
  context: AgentHubInboxEntryContext
  controlRef: React.Ref<AgentHubCardControl> | null
}): React.JSX.Element {
  const sender = agentHubInboxSender(group, context.actions.locationOf)
  const offline = useBotHostOffline(sender.hostId)
  const host = useBotHostLabel(sender.hostId) ?? sender.hostChip
  const muted = useAgentHubSenderMuted(agentHubInboxSenderMuteKey(sender))
  const senderMenu = agentHubInboxSenderMenu(group, sender, context, muted)
  const menu = entry.kind === 'ask' ? agentHubInboxAskMenu(entry, context, onToggle) : senderMenu
  const kind =
    entry.kind === 'ask' || entry.kind === 'fail'
      ? entry.kind
      : entry.kind === 'result'
        ? 'done'
        : null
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
            data-agent-hub-ask-line={entry.kind === 'ask' ? '' : undefined}
            onClick={onToggle}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left hover:bg-foreground/[0.05]"
          >
            <AgentHubInboxFace
              bot={sender.bot}
              agentType={sender.thread?.agentType ?? null}
              kind={kind}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium">
                {open ? sender.name : title}
              </span>
              <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                {open ? null : <span className="truncate">{sender.name}</span>}
                {sender.handle ? <span className="shrink-0">{sender.handle}</span> : null}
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
        {entry.kind === 'ask' && open ? (
          <AgentHubInboxAskLine
            entry={entry}
            active
            offline={offline}
            context={context}
            controlRef={controlRef ?? undefined}
            onActivate={onToggle}
          />
        ) : null}
        {open && (entry.kind === 'result' || entry.kind === 'fail') ? (
          <AgentHubInboxResultsLine entries={[entry]} context={context} selected defaultOpen />
        ) : null}
        {open && entry.kind === 'suggestion' ? (
          <AgentHubInboxEntryView entry={entry} context={context} />
        ) : null}
      </fieldset>
    </div>
  )
}
