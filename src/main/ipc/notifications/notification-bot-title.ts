import type { NotificationDispatchRequest } from '../../../shared/notifications/notification-settings-types'
import { sliceAtCodeUnitLimit } from '../../../shared/text/surrogate-safe-text-slice'

export type NotificationTranslator = (key: string, fallback: string) => string

export const NOTIFICATION_AGENT_LABEL_MAX_LENGTH = 40

// Fill after translating: headless, pre-init and wrapped translators only map keys to templates.
export function fillNotificationPlaceholders(
  template: string,
  values: Record<string, string | undefined>
): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (placeholder, name: string) => {
    const value = Object.hasOwn(values, name) ? values[name] : undefined
    return value !== undefined ? value : placeholder
  })
}

// A bot's question or result is titled with its name; every other outcome keeps the usual title.
export function botNotificationTitle(
  args: NotificationDispatchRequest,
  translate: NotificationTranslator
): string | null {
  const name = normalizeNotificationText(args.botName, NOTIFICATION_AGENT_LABEL_MAX_LENGTH)
  if (!name) {
    return null
  }
  if (args.agentState === 'blocked' || args.agentState === 'waiting') {
    return fillNotificationPlaceholders(
      translate('notifications.bot.asksYou', '{{name}} asks you'),
      { name }
    )
  }
  if (args.agentState === 'done' && (args.agentTurnOutcome ?? 'success') === 'success') {
    return fillNotificationPlaceholders(
      translate('notifications.bot.finished', '{{name}} finished'),
      { name }
    )
  }
  return null
}

export function normalizeNotificationText(
  value: string | null | undefined,
  maxLength: number
): string {
  const normalized = value?.replace(/\s+/g, ' ').trim() ?? ''
  return normalized.length <= maxLength
    ? normalized
    : `${sliceAtCodeUnitLimit(normalized, maxLength - 1)}…`
}
