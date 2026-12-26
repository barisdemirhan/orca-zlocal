import { ExternalLink, Lightbulb, MoreHorizontal } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { useBotHostOffline } from '@/lib/bot-host-views'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'
import { Button } from '@/components/ui/button'
import { folderWorkspaceKey } from '../../../../shared/workspace/identity/workspace-scope'
import type { Suggestion, SuggestionSource } from '../../../../shared/bots/bot-look-around'
import { dismissSuggestion, startSuggestion } from '../bots/bot-up-next-actions'
import type { AgentHubInboxEntryContext } from './AgentHubInboxEntryView'
import { HubChip } from './AgentHubInlineLabels'
import { AgentHubInboxContextMenu, AgentHubInboxMoreMenu } from './AgentHubInboxMenu'
import { AgentHubInboxTime } from './AgentHubInboxParts'
import { TextAction } from './AgentHubInboxRowActions'
import {
  agentHubInboxSenderMenu,
  agentHubInboxSenderMuteKey,
  type AgentHubInboxMenuItem
} from './agent-hub-inbox-menus'
import { agentHubInboxSender } from './agent-hub-inbox-sender'
import { useAgentHubSenderMuted } from './agent-hub-sender-mute'
import type { AgentHubInboxRow, AgentHubInboxView } from './use-agent-hub-inbox-view'

/** Shown by the row's own actions, so the age and the source step aside. */
const ACTIONS_ON_HOVER =
  'hidden group-hover/row:flex group-focus-within/row:flex has-[[data-state=open]]:flex'
const AGE_ON_REST =
  'group-hover/row:hidden group-focus-within/row:hidden group-has-[[data-state=open]]/row:hidden'

// Brand names stay as they are in every language.
const SOURCE_NAMES: Record<SuggestionSource, string> = {
  slack: 'Slack',
  linear: 'Linear',
  github: 'GitHub'
}

const firstLine = (text: string): string => text.trim().split('\n')[0] ?? ''

/** One suggestion inside its bot's card: the idea, and the request Start would send. */
export function AgentHubInboxSuggestionRow({
  row,
  view,
  context
}: {
  row: AgentHubInboxRow
  view: AgentHubInboxView
  context: AgentHubInboxEntryContext
}): React.JSX.Element | null {
  const { entry, group } = row
  const { payload } = entry
  const sender = agentHubInboxSender(group, context.actions.locationOf)
  const offline = useBotHostOffline(sender.hostId)
  const muted = useAgentHubSenderMuted(agentHubInboxSenderMuteKey(sender))
  const translate = useTranslate()
  if (payload.type !== 'suggestion') {
    return null
  }
  const { bot, suggestion } = payload
  const selected = view.selectedKey === entry.id
  const open = view.expandedKey === entry.id
  const toggle = (): void => view.toggle(entry.id)
  const start = (): void => void startSuggestion(bot, suggestion.id)
  const dismiss = (): void => void dismissSuggestion(bot, suggestion.id)
  const openSource = suggestion.link
    ? (event?: Pick<MouseEvent, 'metaKey' | 'ctrlKey' | 'shiftKey'>): void =>
        void openAppHttpLink(suggestion.link!, {
          worktreeId: folderWorkspaceKey(bot.folderWorkspaceId),
          event
        })
    : null
  const senderMenu = agentHubInboxSenderMenu(group, sender, context, muted).map(
    (item, index): AgentHubInboxMenuItem =>
      index === 0 ? { ...item, separatorBefore: true } : item
  )
  const menu: AgentHubInboxMenuItem[] = [
    { id: 'start', label: translate('agentHub.bots.suggestionStart', 'Start'), onSelect: start },
    ...(openSource
      ? [
          {
            id: 'open-source',
            label: translate('agentHub.inbox.openSource', 'Open source'),
            onSelect: () => openSource()
          }
        ]
      : []),
    {
      id: 'dismiss',
      label: translate('agentHub.bots.suggestionDismiss', 'Dismiss'),
      onSelect: dismiss
    },
    ...senderMenu
  ]
  const why = firstLine(suggestion.why)

  return (
    <div
      data-agent-hub-inbox-row
      data-agent-hub-sender
      data-agent-hub-suggestion
      data-selected={selected}
      data-offline={offline}
    >
      <AgentHubInboxContextMenu items={menu}>
        <div
          data-selected={selected}
          className="group/row flex min-w-0 items-center gap-1 rounded-lg pr-1.5 hover:bg-foreground/[0.05] data-[selected=true]:bg-foreground/[0.05]"
        >
          <button
            type="button"
            aria-expanded={open}
            onClick={toggle}
            className={cn(
              'flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1.5 pl-7 text-left',
              offline && 'opacity-60'
            )}
          >
            <Lightbulb
              aria-hidden
              className={cn(
                'size-3.5 shrink-0 text-muted-foreground group-hover/row:text-foreground',
                selected && 'text-foreground'
              )}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px]">{suggestion.title}</span>
              {why && !open ? (
                <span className="block truncate text-xs text-muted-foreground">{why}</span>
              ) : null}
            </span>
          </button>
          <span
            className={cn('shrink-0 items-center gap-0.5', selected ? 'flex' : ACTIONS_ON_HOVER)}
          >
            <TextAction disabled={offline} onClick={start}>
              {translate('agentHub.bots.suggestionStart', 'Start')}
            </TextAction>
            <TextAction disabled={offline} onClick={dismiss}>
              {translate('agentHub.bots.suggestionDismiss', 'Dismiss')}
            </TextAction>
            <AgentHubInboxMoreMenu items={menu} label={translate('agentHub.inbox.more', 'More')}>
              <MoreHorizontal className="size-3.5" />
            </AgentHubInboxMoreMenu>
          </span>
          <span
            className={cn(
              'shrink-0 items-center gap-1.5',
              selected ? 'hidden' : cn('flex', AGE_ON_REST)
            )}
          >
            {suggestion.source ? <HubChip>{SOURCE_NAMES[suggestion.source]}</HubChip> : null}
            <AgentHubInboxTime since={entry.since} now={context.now} />
          </span>
        </div>
      </AgentHubInboxContextMenu>
      <fieldset
        disabled={offline}
        hidden={!open}
        className={cn('min-w-0 border-0 py-0 pr-1 pb-1 pl-[50px]', offline && 'opacity-60')}
      >
        {open ? (
          <SuggestionDetail
            suggestion={suggestion}
            onStart={start}
            onDismiss={dismiss}
            onOpenSource={openSource}
          />
        ) : null}
      </fieldset>
    </div>
  )
}

function SuggestionDetail({
  suggestion,
  onStart,
  onDismiss,
  onOpenSource
}: {
  suggestion: Suggestion
  onStart: () => void
  onDismiss: () => void
  onOpenSource: ((event?: Pick<MouseEvent, 'metaKey' | 'ctrlKey' | 'shiftKey'>) => void) | null
}): React.JSX.Element {
  const translate = useTranslate()
  return (
    <div className="flex min-w-0 flex-col gap-2 pt-0.5">
      <p className="text-xs leading-relaxed text-muted-foreground">{suggestion.why}</p>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
          {translate('agentHub.inbox.suggestionAsk', 'Request to the bot')}
        </span>
        <div className="scrollbar-sleek max-h-40 overflow-auto rounded-lg border border-foreground/[0.07] bg-foreground/[0.04] px-2.5 py-2 text-xs whitespace-pre-wrap">
          {suggestion.ask}
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <Button type="button" size="xs" onClick={onStart}>
          {translate('agentHub.bots.suggestionStart', 'Start')}
        </Button>
        <Button type="button" variant="ghost-muted" size="xs" onClick={onDismiss}>
          {translate('agentHub.bots.suggestionDismiss', 'Dismiss')}
        </Button>
        {onOpenSource ? (
          <Button
            type="button"
            variant="ghost-muted"
            size="xs"
            className="ml-auto"
            onClick={(event) => onOpenSource(event)}
          >
            <ExternalLink />
            {translate('agentHub.inbox.openSource', 'Open source')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
