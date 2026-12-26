import {
  bucketAppliesToDemand,
  type AccountQuotaDemand
} from '../../../../shared/agent-accounts/next-account-in-order'
import type { ProviderRateLimits } from '../../../../shared/agent-usage/rate-limits/rate-limit-types'
import type { NativeChatUsageLimitCut } from '../../../../shared/native-chat/transcript/continuation/native-chat-usage-limit-cut'
import { legacyBlockerWindow } from '../../../../shared/agent-session/failures/agent-session-usage-limit'
import type { UsageLimitHoldCut } from './structured-agent-session-usage-limit-chain'

const SESSION_WINDOW_MS = 5 * 60 * 60 * 1000
// A reading can still lag a little under 100% right after a limit; a plan upgrade drops far below.
const RECOVERED_MAX_USED_PERCENT = 50
const SAME_RESET_TOLERANCE_MS = 10 * 60_000

/** Only the window that stopped the turn counts: account room says nothing about a model's limit. */
export const stoppingWindowRecovered = (
  cut: UsageLimitHoldCut,
  reading: ProviderRateLimits,
  allowUnnamed: boolean
) => {
  // Codex lacks a limit name when its own numbers read low, so only Claude guesses from the date.
  const windows = cut.window
    ? [cut.window]
    : !allowUnnamed
      ? [undefined]
      : cut.blockers?.length
        ? cut.blockers.map(legacyBlockerWindow)
        : reading.provider === 'claude' && cut.turnEndedAt !== undefined
          ? [cut.resetsAt - cut.turnEndedAt > SESSION_WINDOW_MS ? 'weekly' : 'session']
          : [undefined]
  return windows.every(
    (window) =>
      (window === 'session' || window === 'weekly') &&
      (reading[window]?.usedPercent ?? 100) <= RECOVERED_MAX_USED_PERCENT
  )
}

/** Some refusals only name a deadline. Room alone cannot identify their stopping window. */
export const deadlineOnlyStopRecovered = (
  { window, blockers }: Pick<NativeChatUsageLimitCut, 'window' | 'blockers'>,
  turnEndedAt: number,
  reading: ProviderRateLimits,
  redeemedAt: number | undefined
) =>
  !window &&
  !blockers?.length &&
  redeemedAt !== undefined &&
  redeemedAt > turnEndedAt &&
  reading.updatedAt >= redeemedAt &&
  (reading.session?.usedPercent ?? 100) <= RECOVERED_MAX_USED_PERCENT &&
  (reading.weekly?.usedPercent ?? 100) < 100

/** An early reset starts a new window after the stop, so its old deadline no longer means anything. */
export const stoppingWindowRenewed = (
  cut: UsageLimitHoldCut,
  turnEndedAt: number,
  reading: ProviderRateLimits
) => {
  const named = cut.blockers?.length
    ? cut.blockers.map(legacyBlockerWindow)
    : cut.window
      ? [cut.window]
      : []
  if (named.some((window) => window !== 'session' && window !== 'weekly')) {
    return false
  }
  const { session, weekly, monthly, fableWeekly } = reading
  // An unnamed stop may be any window long enough to reach its deadline.
  const windows = named.length
    ? named.map((window) => (window === 'session' ? session : weekly))
    : [session, weekly, monthly, fableWeekly].filter(
        (w) => w && w.windowMinutes * 60_000 >= cut.resetsAt - turnEndedAt - SAME_RESET_TOLERANCE_MS
      )
  const renewed = windows.map((w) => {
    if (!w || (w.resetsAt === null && w.usedPercent > 0)) {
      return undefined
    }
    // An idle window's start slides with the clock, so it only counts before the first retry.
    if (w.usedPercent === 0 && (cut.chain ?? 0) > 0) {
      return false
    }
    if (w.resetsAt === null) {
      return true
    }
    if (w.resetsAt <= cut.resetsAt + SAME_RESET_TOLERANCE_MS) {
      return Math.abs(w.resetsAt - cut.resetsAt) <= SAME_RESET_TOLERANCE_MS ? undefined : false
    }
    return w.resetsAt - w.windowMinutes * 60_000 > turnEndedAt
  })
  return (
    !renewed.includes(undefined) && (named.length ? renewed.every(Boolean) : renewed.some(Boolean))
  )
}

/** A Claude model's own weekly limit says nothing once the chat runs another model. */
export const stoppedOnAnotherModel = (
  { blockers }: UsageLimitHoldCut,
  demand: AccountQuotaDemand | undefined
) =>
  demand?.provider === 'claude' &&
  !!blockers?.length &&
  blockers.every(
    (b) =>
      b.provider === 'claude' &&
      (b.scope === 'fableWeekly' || b.scope === 'ordinaryWeekly') &&
      !bucketAppliesToDemand('claude', `c.${b.scope}`, demand)
  )
