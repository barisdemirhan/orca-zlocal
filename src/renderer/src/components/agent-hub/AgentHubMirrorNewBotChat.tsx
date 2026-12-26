import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { useTranslate } from '@/i18n/use-translate'
import { useAgentDetectionTargetForWorktree } from '@/lib/agent-session/launch/inventory/useAgentDetectionTarget'
import {
  sharedBotHostOf,
  useSharedBotHosts
} from '@/runtime/hosts/shared-bot-hosts/shared-bot-host-catalog'
import type { Bot, BotAgent } from '../../../../shared/bot-types'
import { botHomeOffers } from '../../../../shared/bots/bot-agent-choices'
import { chatUnavailableLabel } from '../agent/launch-menu/agent-menu-row-presentation'
import { useNewTabAgentMenuRows } from '../agent/launch-menu/use-new-tab-agent-menu-rows'
import { botAgentLabel } from '../bots/bot-presentation'
import { useSharedBotOwnerAgents } from '../bots/sharing/use-shared-bot-menu-reads'
import { resolveWorkspaceAction, startWorkspaceAgentSession } from '../bots/workspace-agent-target'

export function AgentHubMirrorNewBotChat({
  bot,
  workspaceId,
  pending,
  onStartChat
}: {
  bot: Bot
  workspaceId: string
  pending: boolean
  onStartChat: (bot: Bot, start: () => Promise<string>) => void
}): React.JSX.Element {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  useSharedBotHosts()
  const shared = sharedBotHostOf(bot.hostId) !== null
  const ownerAgents = useSharedBotOwnerAgents(bot, shared, open)
  const menu = useNewTabAgentMenuRows(
    workspaceId,
    open,
    useAgentDetectionTargetForWorktree(workspaceId)
  )
  const offers = botHomeOffers(bot, menu, shared ? { ownerAgents } : null)
  const sideChat = (agent: BotAgent): void => {
    const resolved = resolveWorkspaceAction(bot, workspaceId)
    onStartChat(bot, () =>
      startWorkspaceAgentSession(resolved.agent, { agent }, resolved.workspaceId)
    )
  }
  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="xs" disabled={pending}>
          <Plus />
          {t('agentHub.mirror.newChat', 'New chat')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        onKeyDown={(event) => event.stopPropagation()}
        onEscapeKeyDown={(event) => event.stopPropagation()}
        onCloseAutoFocus={(event) => {
          if (pending) {
            event.preventDefault()
          }
        }}
      >
        {offers.agents.map(({ agent, unavailable }) => {
          const label = t('bots.newAgentChat', 'New {{agent}} Chat', {
            agent: botAgentLabel(agent)
          })
          return unavailable ? (
            <DropdownMenuItem key={agent} variant="create" disabled>
              <AgentIcon agent={agent} size={14} className="size-3.5 text-current" />
              <span className="min-w-0 flex-1 truncate">{label}</span>
              <span className="font-normal text-muted-foreground">
                {chatUnavailableLabel(unavailable)}
              </span>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={agent} variant="create" onSelect={() => sideChat(agent)}>
              <AgentIcon agent={agent} size={14} className="size-3.5 text-current" />
              <span className="min-w-0 flex-1 truncate">{label}</span>
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
