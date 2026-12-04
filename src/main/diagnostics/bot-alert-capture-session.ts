import { randomUUID } from 'node:crypto'
import {
  BotAlertCaptureAck,
  BotAlertCapturePacket,
  botAlertVisibilityProven,
  type BotAlertCaptureControl,
  type BotAlertCaptureRecord,
  type BotAlertCaptureSnapshot,
  type BotAlertNativeWindow,
  type BotAlertRendererEvent
} from '../../shared/diagnostics/bot-alert-capture'

type Scope = { hostId: string; botId: string; seconds: number }
type ActiveCard = { event: BotAlertRendererEvent; visible: boolean; shown: boolean }

function copyRecord(event: BotAlertCaptureRecord): BotAlertCaptureRecord {
  return {
    ...event,
    window: { ...event.window },
    ...(event.runIds ? { runIds: [...event.runIds] } : {}),
    ...(event.visibility ? { visibility: { ...event.visibility } } : {}),
    ...(event.lifetime ? { lifetime: { ...event.lifetime } } : {})
  }
}

export class BotAlertCaptureSession {
  private state: BotAlertCaptureSnapshot | null = null
  private events: BotAlertCaptureRecord[] = []
  private cards = new Map<string, ActiveCard>()
  private timer: ReturnType<typeof setTimeout> | null = null
  private rendererSequence = 0
  private recordSequence = 0

  constructor(
    private readonly host: {
      sourceVersion: string
      readWindow: () => BotAlertNativeWindow | null
      sendControl: (control: BotAlertCaptureControl) => void
    }
  ) {}

  start(scope: Scope): BotAlertCaptureSnapshot {
    if (this.active()) {
      throw new Error('A bot alert capture is already active')
    }
    if (!Number.isInteger(scope.seconds) || scope.seconds < 1 || scope.seconds > 900) {
      throw new Error('Capture seconds must be between 1 and 900')
    }
    if (!this.host.readWindow()) {
      throw new Error('The Mac main window is unavailable')
    }
    const startedAt = Date.now()
    this.events = []
    this.cards.clear()
    this.rendererSequence = 0
    this.recordSequence = 0
    this.state = {
      captureId: randomUUID(),
      hostId: scope.hostId,
      botId: scope.botId,
      sourceVersion: this.host.sourceVersion,
      startedAt,
      expiresAt: startedAt + scope.seconds * 1000,
      stoppedAt: null,
      stopReason: null,
      rendererReady: false,
      rendererStopped: false,
      lostEvents: 0,
      rejectedEvents: 0,
      shownCards: 0,
      events: this.events
    }
    const captureId = this.state.captureId
    this.timer = setTimeout(() => {
      if (this.state?.captureId === captureId) {
        this.stop(captureId, 'expired')
      }
    }, scope.seconds * 1000)
    this.nativeChanged()
    this.host.sendControl(this.control()!)
    return this.read(this.state.captureId)
  }

  control(): BotAlertCaptureControl | null {
    const state = this.active()
    return state
      ? {
          captureId: state.captureId,
          hostId: state.hostId,
          botId: state.botId,
          expiresAt: state.expiresAt
        }
      : null
  }

  read(captureId: string): BotAlertCaptureSnapshot {
    this.active()
    const state = this.identified(captureId)
    return {
      ...state,
      events: this.events.map(copyRecord)
    }
  }

  stop(captureId: string, reason = 'stopped'): BotAlertCaptureSnapshot {
    const state = this.identified(captureId)
    if (state.stoppedAt === null) {
      state.stoppedAt = Math.min(Date.now(), state.expiresAt)
      state.stopReason = reason
      if (this.timer !== null) {
        clearTimeout(this.timer)
      }
      this.timer = null
      this.cards.clear()
      this.host.sendControl({ captureId, stopped: true })
    }
    return {
      ...state,
      events: this.events.map(copyRecord)
    }
  }

  receive(input: unknown): void {
    const state = this.active()
    if (
      !state ||
      !input ||
      typeof input !== 'object' ||
      !('captureId' in input) ||
      input.captureId !== state.captureId
    ) {
      return
    }
    const parsed = BotAlertCapturePacket.safeParse(input)
    if (!parsed.success) {
      state.rejectedEvents += 1
      return
    }
    const { sequence, event } = parsed.data
    if (sequence <= this.rendererSequence) {
      state.rejectedEvents += 1
      return
    }
    state.lostEvents += sequence - this.rendererSequence - 1
    this.rendererSequence = sequence
    if (
      event.target !== `${state.hostId}:${state.botId}` ||
      event.at < state.startedAt ||
      event.at >= state.expiresAt
    ) {
      state.rejectedEvents += 1
      return
    }
    const window = this.host.readWindow()
    if (!window) {
      this.stop(state.captureId, 'window-closed')
      return
    }
    this.append({
      eventId: event.eventId,
      type: event.type,
      phase: event.phase,
      target: event.target,
      cardCount: 0,
      window,
      runIds: event.runIds,
      status: event.status,
      quiet: event.quiet,
      surface: event.surface,
      rendererAt: event.at,
      visibility: event.visibility,
      lifetime: event.lifetime,
      dismissCause: event.dismissCause
    })
    const proven = !event.visibility || botAlertVisibilityProven(event.visibility)
    if (event.phase === 'visible') {
      if (this.cards.size >= 256 && !this.cards.has(event.eventId)) {
        this.cards.delete(this.cards.keys().next().value!)
        state.lostEvents += 1
      }
      const shown = this.cards.get(event.eventId)?.shown ?? false
      this.cards.set(event.eventId, { event, visible: proven, shown })
    } else if (event.phase === 'visible-again' || (event.phase === 'sample' && event.visibility)) {
      const card = this.cards.get(event.eventId)
      if (card) {
        card.event = event
        card.visible = proven
      }
    } else if (event.phase === 'hidden' || event.phase === 'detached') {
      const card = this.cards.get(event.eventId)
      if (card) {
        card.visible = false
      }
    } else if (event.phase === 'unmounted') {
      this.cards.delete(event.eventId)
    }
    this.countShown(window)
  }

  acknowledge(input: unknown): void {
    this.active()
    const parsed = BotAlertCaptureAck.safeParse(input)
    if (!parsed.success || parsed.data.captureId !== this.state?.captureId) {
      return
    }
    const state = this.state
    const ack = parsed.data
    if (ack.sequence < this.rendererSequence) {
      state.rejectedEvents += 1
      return
    }
    if (ack.stopped && !state.rendererStopped) {
      if (state.stoppedAt === null) {
        this.stop(state.captureId, 'renderer-stopped')
      }
      state.rendererStopped = true
      state.lostEvents += Math.max(0, ack.sequence - this.rendererSequence)
      this.rendererSequence = Math.max(ack.sequence, this.rendererSequence)
    } else if (state.stoppedAt === null) {
      state.rendererReady = true
    }
  }

  nativeChanged(): void {
    const state = this.active()
    if (!state) {
      return
    }
    const window = this.host.readWindow()
    if (!window) {
      this.stop(state.captureId, 'window-closed')
      return
    }
    this.append({
      eventId: state.captureId,
      type: 'window',
      phase: 'native',
      target: `${state.hostId}:${state.botId}`,
      cardCount: 0,
      window
    })
    this.countShown(window)
  }

  dispose(): void {
    if (this.state) {
      this.stop(this.state.captureId, 'window-closed')
    }
  }

  private active(): BotAlertCaptureSnapshot | null {
    const state = this.state
    if (state && state.stoppedAt === null && Date.now() >= state.expiresAt) {
      this.stop(state.captureId, 'expired')
    }
    return state?.stoppedAt === null ? state : null
  }

  private identified(id: string): BotAlertCaptureSnapshot {
    if (!this.state || this.state.captureId !== id) {
      throw new Error('Unknown bot alert capture')
    }
    return this.state
  }

  private append(event: Omit<BotAlertCaptureRecord, 'sequence' | 'at'>): void {
    this.events.push(copyRecord({ ...event, sequence: ++this.recordSequence, at: Date.now() }))
    if (this.events.length > 256) {
      this.events.shift()
      this.state!.lostEvents += 1
    }
  }

  private countShown(window: BotAlertNativeWindow): void {
    if (!window.isVisible || window.isMinimized) {
      return
    }
    for (const card of this.cards.values()) {
      if (!card.visible || card.shown) {
        continue
      }
      card.shown = true
      this.state!.shownCards += 1
      this.append({
        eventId: card.event.eventId,
        type: card.event.type,
        phase: 'shown',
        target: card.event.target,
        cardCount: 1,
        window,
        runIds: card.event.runIds,
        surface: card.event.surface,
        visibility: card.event.visibility
      })
    }
  }
}
