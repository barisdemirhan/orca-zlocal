import {
  isTerminalInputTooLargeWithYield,
  TERMINAL_INPUT_TOO_LARGE_ERROR
} from '../../../../shared/terminal/input/terminal-input'
import type { WriteSettlement } from '../../../../shared/terminal/pty/lifecycle/pty-write-settlement'
import type { RuntimeTerminalSend } from '../../../../shared/terminal/runtime/runtime-terminal-send-contract'

export function buildTerminalSendPayload(action: {
  text?: string
  enter?: boolean
  interrupt?: boolean
}): string | null {
  let payload = ''
  if (typeof action.text === 'string' && action.text.length > 0) {
    payload += action.text
  }
  if (action.enter) {
    payload += '\r'
  }
  if (action.interrupt) {
    payload += '\x03'
  }
  return payload.length > 0 ? payload : null
}

export async function assertTerminalInputWithinLimitWithYield(
  text: string | undefined
): Promise<void> {
  if (text && (await isTerminalInputTooLargeWithYield(text))) {
    throw new Error(TERMINAL_INPUT_TOO_LARGE_ERROR)
  }
}

export function terminalSendResult(
  handle: string,
  writeSettlement: WriteSettlement | undefined,
  payload: string
): RuntimeTerminalSend {
  return {
    handle,
    accepted: !writeSettlement || writeSettlement.outcome === 'accepted',
    ...(writeSettlement ? { writeSettlement } : {}),
    bytesWritten:
      !writeSettlement || writeSettlement.outcome === 'accepted'
        ? Buffer.byteLength(payload, 'utf8')
        : 0
  }
}
