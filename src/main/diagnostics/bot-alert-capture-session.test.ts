import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type {
  BotAlertCaptureControl,
  BotAlertNativeWindow,
  BotAlertRendererEvent
} from '../../shared/diagnostics/bot-alert-capture'
import { BotAlertCaptureParams } from '../../shared/diagnostics/bot-alert-capture'
import { BotAlertCaptureSession } from './bot-alert-capture-session'

const scope = { hostId: 'runtime:fixture-host', botId: 'fixture-bot', seconds: 2 }
const target = 'runtime:fixture-host:fixture-bot'
const visibleWindow = { windowId: 1, webContentsId: 2, isVisible: true, isMinimized: false }
function harness(window: BotAlertNativeWindow = visibleWindow) {
  let currentWindow: BotAlertNativeWindow | null = { ...window }
  const controls: BotAlertCaptureControl[] = []
  const capture = new BotAlertCaptureSession({
    sourceVersion: 'fixture-version',
    readWindow: () => currentWindow,
    sendControl: (control) => controls.push(control)
  })
  const initial = capture.start(scope)
  let sequence = 0
  const event = (
    phase: BotAlertRendererEvent['phase'],
    id = 'event-1',
    type = 'runs:done',
    extra = {}
  ): void =>
    capture.receive({
      captureId: initial.captureId,
      sequence: ++sequence,
      event: {
        at: Date.now(),
        sequence,
        eventId: id,
        type,
        phase,
        target,
        surface: 'bot-card',
        cardCount: phase === 'visible' ? 1 : 0,
        runIds: ['run-1'],
        ...extra
      }
    })
  return {
    capture,
    initial,
    controls,
    event,
    read: () => capture.read(initial.captureId),
    setWindow: (value: BotAlertNativeWindow | null) => {
      currentWindow = value
      capture.nativeChanged()
    }
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(1000)
})
afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

test('counts a laid-out card only while its native window is visible, once per presentation', () => {
  const h = harness({ ...visibleWindow, isVisible: false })
  h.event('received', 'run-1', 'run', { quiet: true, status: 'completed' })
  h.event('quiet', 'run-1', 'run', { quiet: true, status: 'completed' })
  h.event('queued')
  expect(h.read().shownCards).toBe(0)
  h.event('visible')
  h.setWindow({ ...visibleWindow, isMinimized: true })
  expect(h.read().shownCards).toBe(0)
  h.setWindow(visibleWindow)
  expect(h.read().shownCards).toBe(1)
  h.event('hidden')
  h.event('visible-again')
  h.setWindow(visibleWindow)
  expect(h.read().shownCards).toBe(1)
  h.event('unmounted')
  h.event('visible')
  expect(h.read().shownCards).toBe(2)
  expect(
    h
      .read()
      .events.filter((record) => record.phase === 'shown')
      .map((record) => [record.cardCount, record.target, record.window])
  ).toEqual([
    [1, target, visibleWindow],
    [1, target, visibleWindow]
  ])
})

test('quiet decisions remain zero while a real result, failure and approval each count one', () => {
  const h = harness()
  h.event('received', 'quiet-run', 'run', { quiet: true })
  h.event('quiet', 'quiet-run', 'run', { quiet: true })
  expect(h.read().shownCards).toBe(0)
  for (const [id, type] of [
    ['result', 'runs:done'],
    ['failure', 'runs:failure'],
    ['approval', 'request:ask']
  ]) {
    h.event('queued', id, type)
    expect(
      h.read().events.filter((event) => event.phase === 'shown' && event.eventId === id)
    ).toHaveLength(0)
    h.event('visible', id, type)
  }
  expect(h.read().shownCards).toBe(3)
  expect(
    h
      .read()
      .events.filter((event) => event.phase === 'shown')
      .map((event) => event.type)
  ).toEqual(['runs:done', 'runs:failure', 'request:ask'])
})

test('rejects content and other targets, reports missing packets and bounded record loss', () => {
  const h = harness()
  h.event('received', 'foreign', 'run', { target: 'runtime:other:fixture-bot' })
  h.event('received', 'private', 'run', { body: 'must never be retained' })
  h.capture.receive({
    captureId: h.initial.captureId,
    sequence: 5,
    event: {
      at: Date.now(),
      sequence: 5,
      eventId: 'valid',
      type: 'run',
      phase: 'quiet',
      target,
      surface: 'bot-card',
      cardCount: 0
    }
  })
  expect(h.read()).toMatchObject({ rejectedEvents: 2, lostEvents: 3, shownCards: 0 })
  expect(JSON.stringify(h.read())).not.toContain('must never be retained')
  for (let index = 0; index < 260; index += 1) {
    h.capture.nativeChanged()
  }
  expect(h.read().events).toHaveLength(256)
  expect(h.read().lostEvents).toBe(9)
  const copy = h.read()
  copy.events[0].window.isVisible = false
  expect(h.read().events[0].window.isVisible).toBe(true)
})

test('expires without polling, closes renderer collection, and rejects late data and stale tokens', () => {
  const h = harness()
  h.capture.acknowledge({ captureId: h.initial.captureId, sequence: 0, stopped: false })
  vi.advanceTimersByTime(2000)
  expect(h.controls.at(-1)).toEqual({ captureId: h.initial.captureId, stopped: true })
  const ended = h.read()
  h.event('visible')
  expect(h.read().events).toEqual(ended.events)
  expect(h.read()).toMatchObject({
    stoppedAt: 3000,
    stopReason: 'expired',
    rendererReady: true,
    shownCards: 0
  })
  h.capture.acknowledge({ captureId: h.initial.captureId, sequence: 2, stopped: true })
  h.capture.acknowledge({ captureId: h.initial.captureId, sequence: 2, stopped: true })
  expect(h.read()).toMatchObject({ rendererStopped: true, lostEvents: 2 })
  const next = h.capture.start(scope)
  h.capture.acknowledge({ captureId: h.initial.captureId, sequence: 2, stopped: true })
  expect(h.capture.read(next.captureId).stoppedAt).toBeNull()
  expect(() => h.capture.stop(h.initial.captureId)).toThrow('Unknown')
  h.capture.stop(next.captureId)
  expect(h.capture.control()).toBeNull()
})

test('requires an explicit bounded paired scope, refuses overlap and fails closed on window loss', () => {
  for (const seconds of [0, 901, 1.5]) {
    expect(BotAlertCaptureParams.safeParse({ action: 'start', ...scope, seconds }).success).toBe(
      false
    )
  }
  for (const hostId of ['local', 'runtime:*']) {
    expect(BotAlertCaptureParams.safeParse({ action: 'start', ...scope, hostId }).success).toBe(
      false
    )
  }
  expect(
    BotAlertCaptureParams.safeParse({ action: 'start', ...scope, body: 'extra' }).success
  ).toBe(false)
  for (const seconds of [1, 900]) {
    expect(BotAlertCaptureParams.safeParse({ action: 'start', ...scope, seconds }).success).toBe(
      true
    )
  }
  const h = harness()
  expect(() => h.capture.start(scope)).toThrow('already active')
  h.setWindow(null)
  expect(h.read()).toMatchObject({ stopReason: 'window-closed', shownCards: 0 })
  expect(() => h.capture.start(scope)).toThrow('unavailable')
})

test('requires positive renderer evidence and counts repeat visibility once until unmounted', () => {
  const h = harness({ ...visibleWindow, isVisible: false })
  const visibility = {
    document: 'visible',
    cssVisible: true,
    hasArea: true,
    inViewport: true,
    intersecting: true,
    trackedVisible: true,
    animating: false,
    cause: 'intersection'
  }
  for (const negative of [
    { document: 'hidden' },
    { cssVisible: false },
    { hasArea: false },
    { inViewport: false },
    { intersecting: false },
    { trackedVisible: false },
    { trackedVisible: null }
  ]) {
    h.event('visible', 'event-1', 'runs:done', { visibility: { ...visibility, ...negative } })
    h.setWindow(visibleWindow)
    expect(h.read().shownCards).toBe(0)
  }
  h.event('sample')
  expect(h.read().shownCards).toBe(0)
  h.event('visible', 'event-1', 'runs:done', { visibility })
  h.event('visible', 'event-1', 'runs:done', { visibility })
  h.event('sample', 'event-1', 'runs:done', {
    visibility: { ...visibility, document: 'hidden', cause: 'document' }
  })
  h.setWindow(visibleWindow)
  h.event('visible-again', 'event-1', 'runs:done', { visibility })
  expect(h.read().shownCards).toBe(1)
  expect(h.read().events.find((event) => event.phase === 'shown')?.visibility).toEqual(visibility)
  const copy = h.read().events.find((event) => event.phase === 'shown')
  if (!copy?.visibility) {
    throw new Error('Missing renderer evidence')
  }
  copy.visibility.document = 'hidden'
  expect(h.read().events.find((event) => event.phase === 'shown')?.visibility?.document).toBe(
    'visible'
  )
  h.event('unmounted')
  h.event('visible', 'event-1', 'runs:done', { visibility })
  expect(h.read().shownCards).toBe(2)
  expect(h.read()).toMatchObject({ lostEvents: 0, rejectedEvents: 0 })
})

test('accepts bounded timer evidence and rejects non-whitelisted visibility data', () => {
  const h = harness()
  h.event('lifetime', 'event-1', 'runs:done', {
    lifetime: { state: 'armed', delayMs: 7000, dueAt: 8000 }
  })
  h.event('lifetime', 'event-1', 'runs:done', {
    lifetime: { state: 'fired', delayMs: 7000, dueAt: 8000 }
  })
  h.event('dismiss-requested', 'event-1', 'runs:done', { dismissCause: 'timer' })
  expect(
    h
      .read()
      .events.filter((event) => event.lifetime)
      .map((event) => event.lifetime)
  ).toEqual([
    { state: 'armed', delayMs: 7000, dueAt: 8000 },
    { state: 'fired', delayMs: 7000, dueAt: 8000 }
  ])
  expect(h.read().events.at(-1)?.dismissCause).toBe('timer')
  for (const extra of [
    {
      visibility: {
        document: 'hidden',
        cssVisible: true,
        hasArea: true,
        inViewport: true,
        intersecting: true,
        trackedVisible: true,
        animating: false,
        cause: 'intersection',
        title: 'excluded'
      }
    },
    { lifetime: { state: 'fired', body: 'excluded' } },
    { x: 12, y: 34 },
    { url: 'excluded' }
  ]) {
    h.event('sample', 'event-1', 'runs:done', extra)
  }
  expect(h.read()).toMatchObject({ rejectedEvents: 4, shownCards: 0 })
  expect(JSON.stringify(h.read())).not.toContain('excluded')
  const copy = h.capture.stop(h.initial.captureId).events.find((event) => event.lifetime)
  if (!copy?.lifetime) {
    throw new Error('Missing timer evidence')
  }
  copy.lifetime.state = 'cancelled'
  expect(h.read().events.find((event) => event.lifetime)?.lifetime?.state).toBe('armed')
})
