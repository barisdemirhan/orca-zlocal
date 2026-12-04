import * as z from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'

const identifier = () => z.string().min(1).max(2048)

export const BotAlertCaptureParams = lazyZodSchema(() =>
  z.discriminatedUnion('action', [
    z.strictObject({
      action: z.literal('start'),
      hostId: z
        .string()
        .max(512)
        .regex(/^runtime:[\w%.-]+$/),
      botId: z.string().regex(/^[\w.-]{1,128}$/),
      seconds: z.number().int().min(1).max(900)
    }),
    z.strictObject({ action: z.literal('read'), captureId: z.string().uuid() }),
    z.strictObject({ action: z.literal('stop'), captureId: z.string().uuid() })
  ])
)

const visibility = lazyZodSchema(() =>
  z.strictObject({
    document: z.enum(['visible', 'hidden', 'unknown']),
    cssVisible: z.boolean(),
    hasArea: z.boolean(),
    inViewport: z.boolean(),
    intersecting: z.boolean(),
    trackedVisible: z.boolean().nullable(),
    animating: z.boolean(),
    cause: z.enum(['mount', 'intersection', 'attributes', 'document', 'animation', 'frame'])
  })
)
const lifetime = lazyZodSchema(() =>
  z.strictObject({
    state: z.enum(['armed', 'paused', 'disabled', 'cancelled', 'fired']),
    dueAt: z.number().int().min(0).optional(),
    delayMs: z.number().int().min(0).optional()
  })
)

export type BotAlertVisibility = z.infer<typeof visibility>
export type BotAlertLifetime = z.infer<typeof lifetime>

export function botAlertVisibilityProven(sample: BotAlertVisibility): boolean {
  return (
    sample.document === 'visible' &&
    sample.cssVisible &&
    sample.hasArea &&
    sample.inViewport &&
    sample.intersecting &&
    sample.trackedVisible === true
  )
}

export const BotAlertCapturePacket = lazyZodSchema(() =>
  z.strictObject({
    captureId: z.string().uuid(),
    sequence: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    event: z.strictObject({
      at: z.number().int().min(0),
      sequence: z.number().int().min(1),
      eventId: identifier(),
      type: z
        .string()
        .regex(
          /^(run|(?:item|signin|access|runs|thread|request|suggestion):(?:ask|done|failure))$/
        ),
      phase: z.enum([
        'received',
        'quiet',
        'result',
        'failure',
        'queued',
        'dropped',
        'mounted',
        'visible',
        'visible-again',
        'hidden',
        'detached',
        'unmounted',
        'sample',
        'lifetime',
        'dismiss-requested'
      ]),
      target: identifier(),
      surface: z.enum(['bot-card', 'orb-caption']),
      cardCount: z.union([z.literal(0), z.literal(1)]),
      runIds: z.array(identifier()).max(64).optional(),
      status: z
        .string()
        .regex(/^[a-z_]{1,64}$/)
        .optional(),
      quiet: z.boolean().optional(),
      visibility: visibility.optional(),
      lifetime: lifetime.optional(),
      dismissCause: z.enum(['timer', 'action']).optional()
    })
  })
)

export const BotAlertCaptureAck = lazyZodSchema(() =>
  z.strictObject({
    captureId: z.string().uuid(),
    sequence: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    stopped: z.boolean()
  })
)

export type BotAlertCaptureRequest = z.infer<typeof BotAlertCaptureParams>
export type BotAlertRendererEvent = z.infer<typeof BotAlertCapturePacket>['event']
export type BotAlertCaptureControl =
  | { captureId: string; hostId: string; botId: string; expiresAt: number }
  | { captureId: string; stopped: true }

export type BotAlertNativeWindow = {
  windowId: number
  webContentsId: number
  isVisible: boolean
  isMinimized: boolean
}
export type BotAlertCaptureRecord = {
  sequence: number
  at: number
  eventId: string
  type: string
  phase: string
  target: string
  cardCount: number
  window: BotAlertNativeWindow
  runIds?: readonly string[]
  status?: string
  quiet?: boolean
  rendererAt?: number
  surface?: 'bot-card' | 'orb-caption'
  visibility?: BotAlertVisibility
  lifetime?: BotAlertLifetime
  dismissCause?: 'timer' | 'action'
}
export type BotAlertCaptureSnapshot = {
  captureId: string
  hostId: string
  botId: string
  sourceVersion: string
  startedAt: number
  expiresAt: number
  stoppedAt: number | null
  stopReason: string | null
  rendererReady: boolean
  rendererStopped: boolean
  lostEvents: number
  rejectedEvents: number
  shownCards: number
  events: readonly BotAlertCaptureRecord[]
}
export type BotAlertCaptureApi = {
  getControl: () => Promise<BotAlertCaptureControl | null>
  onControl: (listener: (control: BotAlertCaptureControl) => void) => () => void
  sendEvent: (packet: unknown) => void
  acknowledge: (ack: { captureId: string; sequence: number; stopped: boolean }) => void
}
