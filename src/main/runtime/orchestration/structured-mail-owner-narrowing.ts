// A session owner's say over its mail (group rooms): what one pass carries, and cards it no longer wants.

import { setImmediate } from 'node:timers/promises'
import type { MessageRow } from './db/orchestration-records'
import type { OrchestrationDb } from './db/orchestration-db'
import { ORCHESTRATION_DELIVERY_BATCH_LIMIT } from './db/messages/mailbox-routing-page'
import { getMessagesByIds } from './db/messages/messages-by-id'
import {
  isQuietOrchestrationPointerBatch,
  selectOrchestrationPointerOwnership
} from './mailbox/terminal-pointer/mailbox-pointer-eligibility'
import type { StructuredMailboxPointerHost } from './mailbox/structured-pointer/structured-mailbox-pointer-host-contract'
import type { QueuedMessageOwed } from '../../native-chat/agent-session-journal/queued-messages/queued-message-consume-error'

type Owner = Pick<StructuredMailboxPointerHost, 'narrowBatch' | 'mailHeld'>
type Selection = Omit<
  Parameters<typeof selectOrchestrationPointerOwnership>[0],
  'waiters' | 'afterSequence'
> & {
  sessionId: string
  offerable: (message: Pick<MessageRow, 'id'>) => boolean
}

/** The next mail a pass may offer `sessionId`; null when the owner changed. Held mail stays
 *  undelivered and must not hide later mail; pages yield so a backlog can't stall main. */
export async function selectOwnedMail(
  deps: {
    host: Owner
    resolveStructuredTarget: (mailboxHandle: string) => { sessionId: string } | null
    getMessageWaiters: (
      handle: string
    ) => Parameters<typeof selectOrchestrationPointerOwnership>[0]['waiters']
  },
  { sessionId, offerable, ...selection }: Selection
): Promise<MessageRow[] | null> {
  const { mailboxHandle } = selection
  let afterSequence: number | undefined
  for (;;) {
    if (deps.host.mailHeld?.(sessionId, mailboxHandle)) {
      return []
    }
    const waiters = deps.getMessageWaiters(mailboxHandle)
    const page = selectOrchestrationPointerOwnership({ ...selection, waiters, afterSequence })
    const selected = page.filter(offerable)
    const narrowed = deps.host.narrowBatch?.(sessionId, selected, mailboxHandle)
    const { messages, ended, held } = narrowed ?? { messages: selected, ended: [], held: false }
    if (ended.length) {
      selection.db.markAsDelivered(ended, mailboxHandle)
    }
    const last = page.at(-1)
    const lastPage = held || !last || page.length < ORCHESTRATION_DELIVERY_BATCH_LIMIT
    if (messages.length || lastPage) {
      const rows = getMessagesByIds(
        selection.db,
        messages.map(({ id }) => id)
      )
      const offered = messages.flatMap(({ id }) => rows.get(id) ?? [])
      const quiet = isQuietOrchestrationPointerBatch(offered, waiters)
      if (!quiet || lastPage) {
        return quiet ? [] : offered
      }
    }
    afterSequence = last.sequence
    await setImmediate()
    if (deps.resolveStructuredTarget(mailboxHandle)?.sessionId !== sessionId) {
      return null
    }
  }
}

/** A waiting card the owner would no longer carry (a stopped group request's mail) is stale, so the
 *  queue withdraws it by the same test a pass retires uncarded mail with, not failing it at handover.
 *  One the owner holds stays in place, unavailable, until its owner takes mail again. */
export function ownerAdjustedOwed(
  owed: QueuedMessageOwed,
  { narrowBatch: narrow, mailHeld }: Owner,
  sessionId: string,
  messageIds: readonly string[],
  db: OrchestrationDb | null,
  mailboxHandle?: string
): QueuedMessageOwed {
  if (owed !== 'owed' || messageIds.length === 0) {
    return owed
  }
  if (mailHeld?.(sessionId, mailboxHandle)) {
    return 'unavailable'
  }
  if (!narrow || !db) {
    return owed
  }
  const rows = messageIds.flatMap((messageId) => db.getMessageById(messageId) ?? [])
  if (!rows.length) {
    return owed
  }
  const narrowed = narrow(sessionId, rows, mailboxHandle)
  if (narrowed.held) {
    return 'unavailable'
  }
  return narrowed.ended.length === rows.length ? 'stale' : owed
}
