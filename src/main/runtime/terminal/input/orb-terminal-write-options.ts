import type { RuntimeTerminalWriteOptions } from './runtime-terminal-writer'
import { readOrbOperations } from '../../agent-hub/agent-hub-orb-operations'

export function protectOrbTerminalWriteOptions<
  T extends Pick<RuntimeTerminalWriteOptions, 'inputKind' | 'beforeWrite'>
>(runtime: object, handle: string, options: T) {
  const beforeWrite = options.beforeWrite
  return {
    ...options,
    beforeWrite: async (ptyId: string, data?: string) => {
      if (options.inputKind !== 'query-reply') {
        readOrbOperations(runtime)?.assertWritable({
          kind: 'terminal',
          ptyId,
          terminalHandle: handle
        })
      }
      await beforeWrite?.(ptyId, data)
    }
  }
}
