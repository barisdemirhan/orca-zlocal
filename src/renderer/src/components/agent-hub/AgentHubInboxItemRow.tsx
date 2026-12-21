import { Check, CircleX } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { cn } from '@/lib/class-names'
import { useBotHostOffline } from '@/lib/bot-host-views'
import { activityThreadStatusId } from '../activity/threads/activity-thread-presentation'
import { AgentHubInboxAskLine } from './AgentHubInboxAskLine'
import type { AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import { HubChip } from './AgentHubInlineLabels'
import { AgentHubInboxContextMenu } from './AgentHubInboxMenu'
import { agentHubInboxLinkWorktreeId } from './agent-hub-inbox-link-peek'
import { AgentHubInboxDot, AgentHubInboxTime } from './AgentHubInboxParts'
import { AgentHubInboxResultDetail } from './AgentHubInboxResultLines'
import { AgentHubInboxRowActions } from './AgentHubInboxRowActions'
import {
  agentHubInboxAskMenu,
  agentHubInboxSenderMenu,
  agentHubInboxSenderMuteKey
} from './agent-hub-inbox-menus'
import {
  agentHubInboxEntryGist,
  agentHubInboxSender,
  agentHubInboxTagText,
  agentHubInboxWorkerText
} from './agent-hub-inbox-sender'
import { useAgentHubSenderMuted } from './agent-hub-sender-mute'
import type { AgentHubInboxRow, AgentHubInboxView } from './use-agent-hub-inbox-view'

/** Shown by the row's own actions, so the age steps aside. */
const ACTIONS_ON_HOVER =
  'hidden group-hover/row:flex group-focus-within/row:flex has-[[data-state=open]]:flex'
const AGE_ON_REST =
  'group-hover/row:hidden group-focus-within/row:hidden group-has-[[data-state=open]]/row:hidden'

function failedLabel(row: AgentHubInboxRow): string {
  const { payload } = row.entry
  return payload.type === 'finished' && activityThreadStatusId(payload.thread) === 'interrupted'
    ? translate('agentHub.inbox.interrupted', 'Interrupted')
    : translate('agentHub.inbox.failed', 'Failed')
}

function rowTitle(row: AgentHubInboxRow): string {
  const { payload } = row.entry
  if (payload.type === 'bot-item' && payload.remaining !== null) {
    return payload.remaining === 1
      ? translate('agentHub.inbox.partialOpenOne', '1 question still open')
      : translate('agentHub.inbox.partialOpenMany', '{{count}} questions still open', {
          count: payload.remaining
        })
  }
  return (
    agentHubInboxEntryGist(row.entry) || translate('agentHub.inbox.openRequest', 'Open request')
  )
}

function StatusMark({ kind }: { kind: AgentHubInboxRow['entry']['kind'] }): React.JSX.Element {
  if (kind === 'fail') {
    return <CircleX aria-hidden className="size-3.5 shrink-0 text-destructive" />
  }
  return kind === 'result' ? (
    <Check aria-hidden className="size-3.5 shrink-0 text-status-success" />
  ) : (
    <AgentHubInboxDot kind="ask" />
  )
}

/** One question or result inside its sender's card. */
export function AgentHubInboxItemRow({
  row,
  projectRow,
  view,
  context
}: {
  row: AgentHubInboxRow
  /** In a project's card the row names its agent and workspace. */
  projectRow: boolean
  view: AgentHubInboxView
  context: AgentHubInboxEntryContext
}): React.JSX.Element {
  const { entry, group } = row
  const { payload } = entry
  const sender = agentHubInboxSender(group, context.actions.locationOf)
  const offline = useBotHostOffline(sender.hostId)
  const muted = useAgentHubSenderMuted(agentHubInboxSenderMuteKey(sender))
  const selected = view.selectedKey === entry.id
  const open = view.expandedKey === entry.id
  const ask = entry.kind === 'ask'
  const toggle = (): void => view.toggle(entry.id)

  const askMenu = ask ? agentHubInboxAskMenu(entry, context, toggle) : []
  const hide = {
    id: 'hide',
    label: translate('agentHub.inbox.menu.hideCard', 'Hide card'),
    separatorBefore: true,
    onSelect: () => context.onLater(entry)
  }
  const menu = ask ? askMenu : [...agentHubInboxSenderMenu(group, sender, context, muted), hide]

  const openable =
    payload.type !== 'request' ||
    context.presentationOf(payload.item.host, payload.item.request).target !== null
  const replyable = !offline && (ask || payload.type === 'finished')
  const worker = row.workerName ?? agentHubInboxWorkerText(entry)
  const tag = ask ? agentHubInboxTagText(entry) : null
  const workspace = sender.thread ? context.actions.locationOf(sender.thread).workspace : null
  // Why: the open answer card says the question itself, so the line above names who asks.
  const answering = open && ask
  const from =
    projectRow && !answering ? [sender.handle, workspace].filter(Boolean).join(' · ') : ''

  return (
    <div
      data-agent-hub-inbox-row
      data-agent-hub-sender
      data-agent-hub-results={ask ? undefined : ''}
      data-agent-hub-fail={ask ? undefined : entry.kind === 'fail'}
      data-selected={selected}
      data-offline={offline}
    >
      <AgentHubInboxContextMenu items={menu} linkWorktreeId={agentHubInboxLinkWorktreeId(payload)}>
        <div
          data-selected={selected}
          className="group/row flex min-w-0 items-center gap-1 rounded-lg pr-1.5 hover:bg-foreground/[0.05] data-[selected=true]:bg-foreground/[0.05]"
        >
          <button
            type="button"
            aria-expanded={open}
            data-agent-hub-ask-line={ask ? '' : undefined}
            onClick={toggle}
            className={cn(
              'flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1.5 pl-7 text-left text-[13px]',
              offline && 'opacity-60'
            )}
          >
            <StatusMark kind={entry.kind} />
            <span className="min-w-0 flex-1 truncate">
              {answering ? sender.name : rowTitle(row)}
            </span>
            {entry.kind === 'fail' ? (
              <span className="shrink-0 rounded bg-destructive/10 px-1.5 text-[11px] text-destructive">
                {failedLabel(row)}
              </span>
            ) : null}
            {tag ? <HubChip tone="ask">{tag}</HubChip> : null}
            {worker ? <HubChip>{worker}</HubChip> : null}
            {from ? (
              <span className="max-w-[40%] shrink-0 truncate text-xs text-muted-foreground">
                {from}
              </span>
            ) : null}
          </button>
          <span
            className={cn('shrink-0 items-center gap-0.5', selected ? 'flex' : ACTIONS_ON_HOVER)}
          >
            <AgentHubInboxRowActions
              onOpen={openable ? () => context.onOpenEntry(entry, false) : null}
              onReply={
                replyable ? () => (ask ? view.answer(entry.id) : view.reply(entry.id)) : null
              }
              onLater={ask ? () => context.onLater(entry) : undefined}
              onMarkRead={
                payload.type === 'finished'
                  ? () => context.onMarkRead([payload.thread.paneKey])
                  : undefined
              }
              more={askMenu.filter(({ id }) => !['answer', 'later', 'open-item'].includes(id))}
            />
          </span>
          <AgentHubInboxTime
            since={entry.since}
            now={context.now}
            className={selected ? 'hidden' : AGE_ON_REST}
          />
        </div>
      </AgentHubInboxContextMenu>
      <fieldset disabled={offline} hidden={!open} className="min-w-0 border-0 py-0 pr-1 pb-1 pl-9">
        {open && ask ? (
          <AgentHubInboxAskLine
            entry={entry}
            active
            offline={offline}
            context={context}
            controlRef={view.controlRef}
            onActivate={toggle}
          />
        ) : null}
        {open && !ask ? (
          <AgentHubInboxResultDetail
            entry={entry}
            replying={view.replyingKey === entry.id}
            onReplyDone={() => view.endReply(true)}
            onReplyCancel={() => view.endReply(false)}
          />
        ) : null}
      </fieldset>
    </div>
  )
}
