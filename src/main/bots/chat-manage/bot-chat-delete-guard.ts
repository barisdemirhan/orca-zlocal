// A chat with open work is never deleted: an item of the bot's in it that is still open, or one whose
// links still hold an open pull request, a live worker or an active wait.
import {
  BOT_ITEM_STATUSES,
  isOpenBotItemStatus,
  type BotItemStatus
} from '../../../shared/bots/bot-items'
import { hasBotItemOpenWork, type BotItemOpenWork } from '../../../shared/bots/bot-item-open-work'
import { inspectBotItemCloseGuard } from '../bot-item-close-guard'
import type { OrcaRuntimeService } from '../../runtime/orca-runtime'

export type BotChatItemWork = { status: BotItemStatus; openWork: BotItemOpenWork }

/** Why the chat can't be deleted, or null when nothing in it is open. */
export function botChatDeleteBlocker(items: readonly BotChatItemWork[]): string | null {
  const open = items.filter((item) => isOpenBotItemStatus(item.status)).length
  if (open > 0) {
    return `It has ${open} open ${open === 1 ? 'item' : 'items'}; close or cancel them first.`
  }
  return items.some((item) => hasBotItemOpenWork(item.openWork))
    ? 'It has open work (a pull request, a worker or a wait); finish or stop it first.'
    : null
}

const ITEMS_CHECKED = 100

export async function readBotChatItemWork(
  runtime: Pick<OrcaRuntimeService, 'botItems'>,
  botId: string,
  chatId: string,
  signal?: AbortSignal
): Promise<BotChatItemWork[]> {
  const { botItems } = runtime
  const { items } = await botItems.store().list({
    botId,
    statuses: BOT_ITEM_STATUSES,
    chatIds: [chatId],
    limit: ITEMS_CHECKED
  })
  return Promise.all(
    items.map(async (item) => {
      const links = await botItems.join.readCloseGuardLinkViews(
        await botItems.store().links(item.uid)
      )
      const { openWork } = await inspectBotItemCloseGuard(
        links,
        botItems.refreshPrState,
        Date.now,
        signal
      )
      return { status: item.status, openWork }
    })
  )
}
