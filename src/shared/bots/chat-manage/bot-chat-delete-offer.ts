// The card a bot shows when it wants a chat deleted: nothing is deleted until the owner accepts it.
import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import type {
  AgentJournalItemBody,
  AgentJournalPlainStatusItem
} from '../../agent-session/journal/agent-session-journal-types'

export const BOT_CHAT_DELETE_OFFER_PRESENTATION = 'bot-chat-delete-offer'

export const BotChatDeleteOfferSchema = lazyZodSchema(() =>
  z.object({
    botId: z.string().min(1),
    offerId: z.string().min(1),
    /** The chat to delete, by the id `orca bot chats` prints. */
    chatId: z.string().min(1),
    title: z.string().max(200),
    reason: z.string().max(300).optional(),
    offeredAt: z.number()
  })
)

export type BotChatDeleteOffer = z.infer<typeof BotChatDeleteOfferSchema>

/** The line a client that can't draw the card shows instead. */
export function botChatDeleteOfferText(offer: BotChatDeleteOffer, botName: string): string {
  const why = offer.reason ? ` (${offer.reason})` : ''
  return `${botName} asks to delete the chat ${JSON.stringify(offer.title || 'New chat')}${why}. Accept it in Orca; nothing is deleted until then.`
}

export function botChatDeleteOfferBody(
  offer: BotChatDeleteOffer,
  botName: string
): AgentJournalPlainStatusItem & { botChatDeleteOffer: BotChatDeleteOffer } {
  return {
    kind: 'status',
    text: botChatDeleteOfferText(offer, botName),
    presentation: BOT_CHAT_DELETE_OFFER_PRESENTATION,
    botChatDeleteOffer: offer
  }
}

/** The offer on a journal item, or null when it carries none or one this build can't read. */
export function botChatDeleteOfferOf(body: AgentJournalItemBody): BotChatDeleteOffer | null {
  if (!('botChatDeleteOffer' in body)) {
    return null
  }
  const parsed = BotChatDeleteOfferSchema.safeParse(body.botChatDeleteOffer)
  return parsed.success ? parsed.data : null
}
