import { MessagesSquare, SquareTerminal } from 'lucide-react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { ContextMenuItem } from '@/components/ui/context-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ResumeInNewCliTooltipText } from '../session-actions/ai-vault-session-cli-fork-copy'

/** History resumes a saved conversation; an open chat's controls copy it. */
export function AiVaultSessionSurfaceSwitchMenuItems({
  action,
  menuKind,
  tooltipSide,
  onResumeInNewChat,
  onResumeInNewCli,
  cliPending = false,
  cliBlockedReason
}: {
  action: 'resume' | 'copy'
  menuKind: 'dropdown' | 'context'
  tooltipSide: 'left' | 'right'
  onResumeInNewChat?: (event: Event) => void
  onResumeInNewCli?: (event: Event) => void
  cliPending?: boolean
  /** Why the terminal action is unavailable right now; its tooltip says so. */
  cliBlockedReason?: string
}): React.JSX.Element {
  const t = useTranslate()
  const Item = menuKind === 'context' ? ContextMenuItem : DropdownMenuItem
  return (
    <>
      {onResumeInNewChat ? (
        <Item onSelect={onResumeInNewChat}>
          <MessagesSquare className="size-3.5" />
          {t(
            'auto.components.right.sidebar.AiVaultSessionRow.resumeInNewNativeChat',
            'Resume in New Chat'
          )}
        </Item>
      ) : null}
      {onResumeInNewCli ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Item
              onSelect={onResumeInNewCli}
              disabled={cliPending || cliBlockedReason !== undefined}
              aria-busy={cliPending}
            >
              {cliPending ? (
                <LoadingSpinner className="size-3.5" />
              ) : (
                <SquareTerminal className="size-3.5" />
              )}
              {action === 'resume'
                ? t(
                    'auto.components.right.sidebar.AiVaultSessionRow.resumeInNewCli',
                    'Resume in New Terminal'
                  )
                : t(
                    'components.tab.bar.SortableTabContextMenu.openTerminalCopy',
                    'Open a copy in terminal'
                  )}
            </Item>
          </TooltipTrigger>
          <TooltipContent side={tooltipSide} sideOffset={8}>
            {cliBlockedReason ?? <ResumeInNewCliTooltipText />}
          </TooltipContent>
        </Tooltip>
      ) : null}
    </>
  )
}
