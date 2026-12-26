import type { CommandSpec } from '../discovery/command-spec'
import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'

export const DIAGNOSTICS_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['diagnostics', 'bot-alerts', 'start'],
    summary:
      'Capture content-free alert decisions and native Mac card visibility for one paired bot',
    usage:
      'orca diagnostics bot-alerts start --bot-host runtime:<environment-id> --bot <bot-id> --seconds <1-900> [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'bot-host', 'bot', 'seconds'],
    valueFlags: ['bot-host', 'bot', 'seconds'],
    notes: [
      'Local Mac owner CLI only. Automatically stops at the deadline; never collects message bodies.'
    ]
  },
  ...(['read', 'stop'] as const).map((action): CommandSpec => ({
    path: ['diagnostics', 'bot-alerts', action],
    summary: `${action === 'read' ? 'Read' : 'Stop'} the selected local bot alert capture`,
    usage: `orca diagnostics bot-alerts ${action} --capture <capture-id> [--json]`,
    allowedFlags: [...GLOBAL_FLAGS, 'capture'],
    valueFlags: ['capture']
  })),
  {
    path: ['diagnostics', 'memory'],
    summary: 'Collect a memory snapshot for Orca and managed terminals',
    rootHelp: { section: 'Diagnostics' },
    usage: 'orca diagnostics memory [--json]',
    allowedFlags: [...GLOBAL_FLAGS],
    notes: [
      'Runs the same host process sweep used by the Resource Usage popover, so call it when you need a point-in-time diagnostic rather than a cheap heartbeat.'
    ],
    examples: ['orca diagnostics memory --json']
  }
]
