import { useContext, useLayoutEffect } from 'react'
import { toast } from 'sonner'
import { botTarget, type BotOnHost } from '@/lib/bot-hosts'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { WorktreeHostContextBadge } from '@/components/sidebar/workspace-card/host/WorktreeHostContextBadge'
import type { Bot } from '../../../../shared/bot-types'
import type { BotItem } from '../../../../shared/bots/bot-items'
import type { BotSessionActivityRow } from '../../../../shared/bots/bot-activity-model'
import { approvalDetailPreview } from '../../../../shared/agent-session/requests/prompts/agent-session-approval-detail-preview'
import { approvalJournalTitleTranslated } from '../native-chat/prompts/native-chat-interactive-prompt'
import { openBotAutomation } from './bot-automation-open'
import { botWorkerRowOpener } from './bot-worker-open'
import { botActivityRowTitle } from './bot-activity-row-title'
import { botErrorMessage } from './bot-presentation'
import { openBotSession } from './bot-session-open'
import { BotChatOpenOverrideContext } from './bot-chat-open-override'
import { useBotHostLabel } from './use-bot-host-label'
import { useBotSessionPrompt } from './use-bot-session-prompt'
import { useStructuredAgentSessionAsyncQuestionSkip } from '../native-chat/prompts/use-structured-agent-session-async-question-skip'
import { NeedRow } from './BotNeedRow'

export type ReportApproval = (key: string, approval: boolean) => void

/** A chat waiting on the owner, said as its prompt reads: an approval, a question, else waiting. */
export function SessionNeedRow({
  bot,
  needKey,
  title,
  sessionId,
  onOpen,
  onApproval
}: {
  bot: BotOnHost
  needKey: string
  title: string
  sessionId: string
  onOpen: () => void
  onApproval: ReportApproval
}): React.JSX.Element {
  const t = useTranslate()
  const { prompt } = useBotSessionPrompt(bot, sessionId)
  const { awaiting, save } = useStructuredAgentSessionAsyncQuestionSkip(botTarget(bot), sessionId)
  const approval = prompt?.body.kind === 'approval'
  // Before paint, so an approval sorts first without showing in its old place.
  useLayoutEffect(() => {
    if (!approval) {
      return undefined
    }
    onApproval(needKey, true)
    return () => onApproval(needKey, false)
  }, [approval, needKey, onApproval])
  const action = { label: t('bots.needs.open', 'Open'), onOpen }
  if (prompt?.body.kind === 'approval') {
    const { body } = prompt
    return (
      <NeedRow
        kind="approval"
        title={title}
        detail={permission(t, approvalJournalTitleTranslated(body) || null)}
        code={body.detail ? approvalDetailPreview(body.detail).split('\n')[0] : null}
        action={action}
      />
    )
  }
  // The question the chat waits on without stopping, as its host publishes it; Skip settles it here.
  const asked = prompt ? null : awaiting
  return (
    <NeedRow
      kind="question"
      title={title}
      detail={
        prompt?.body.kind === 'question'
          ? prompt.body.question
          : asked?.text || t('bots.needs.waiting', 'Waiting for you')
      }
      action={action}
      skip={
        asked && save
          ? {
              label: t('components.native-chat.question.skip', 'Skip'),
              onOpen: () =>
                void save(asked.itemId).catch((error: unknown) =>
                  toast.error(botErrorMessage(error))
                )
            }
          : null
      }
    />
  )
}

/** "Permission · Bash" when the tool is known, else what any approval says. */
function permission(t: Translate, tool: string | null): string {
  return tool
    ? t('bots.needs.permissionTool', 'Permission · {{tool}}', { tool })
    : t('bots.needs.permission', 'Permission needed')
}

/** A worker's terminal or a terminal run asks in its own pane. */
function paneOpener(row: BotSessionActivityRow, bot: BotOnHost): (() => void) | null {
  switch (row.kind) {
    case 'worker':
      return botWorkerRowOpener(row, botTarget(bot))
    case 'run':
      return () => openBotAutomation(bot.hostId, row.automationId, row.runId)
    case 'thread':
      return null
  }
}

export function SessionRowNeed({
  bot,
  needKey,
  row,
  itemOf,
  onApproval
}: {
  bot: Bot
  needKey: string
  row: BotSessionActivityRow
  itemOf: (dispatchId: string) => BotItem | null
  onApproval: ReportApproval
}): React.JSX.Element {
  const t = useTranslate()
  const override = useContext(BotChatOpenOverrideContext)
  const title = botActivityRowTitle(row)
  const sessionId = row.kind === 'worker' ? null : row.sessionId
  const hostLabel = useBotHostLabel(row.kind === 'worker' ? (row.hostId ?? 'local') : 'local')
  if (sessionId) {
    return (
      <SessionNeedRow
        bot={bot}
        needKey={needKey}
        title={title}
        sessionId={sessionId}
        onOpen={() => override?.session?.(bot, sessionId, title) || openBotSession(bot, sessionId)}
        onApproval={onApproval}
      />
    )
  }
  const open = paneOpener(row, bot)
  // An item's worker asks under the item's title, its own name first so two of them read apart.
  const item = row.kind === 'worker' && row.dispatchId ? itemOf(row.dispatchId) : null
  const tool = row.kind === 'worker' ? (row.tool ?? null) : null
  const asks =
    row.dot === 'permission'
      ? permission(t, tool?.name ?? null)
      : t('bots.needs.waiting', 'Waiting for you')
  return (
    <NeedRow
      kind={row.dot === 'permission' ? 'approval' : 'question'}
      title={item?.title ?? title}
      worker={item ? title : null}
      number={item?.number ?? null}
      host={hostLabel ? <WorktreeHostContextBadge label={hostLabel} /> : null}
      detail={
        open
          ? asks
          : t('bots.needs.whereItRuns', '{{need}} · open it where it runs', { need: asks })
      }
      code={tool?.input ?? null}
      action={open ? { label: t('bots.needs.open', 'Open'), onOpen: open } : null}
    />
  )
}
