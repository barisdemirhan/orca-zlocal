import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'
import type { CommandSpec } from '../discovery/command-spec'

const ACCESS_NOTES = [
  'What you may change depends on Settings > Agent access in the Orca desktop app: a key is free (applied at once), needs approval (a card asks the user) or is off. `orca settings list` shows each key’s access.',
  'Keys that widen an agent’s own reach (permissions, default arguments, accounts, pairing) can only be changed in the desktop app.'
]

export const SETTINGS_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['settings', 'list'],
    summary: 'List the Orca settings you may change from the CLI, with their value and access',
    usage: 'orca settings list [--writable] [--bot <name>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'writable', 'bot'],
    booleanFlags: ['writable'],
    notes: [
      ...ACCESS_NOTES,
      '--writable hides the keys that are off for you. The locked keys are listed at the end.',
      '--bot shows the bot.* keys of another bot; inside a bot’s chat they show that bot.'
    ]
  },
  {
    path: ['settings', 'get'],
    summary: 'Show one setting’s value and your access to it',
    usage: 'orca settings get <key> [--bot <name>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'key', 'bot'],
    positionalArgs: ['key']
  },
  {
    path: ['settings', 'set'],
    summary: 'Change one setting',
    usage: 'orca settings set <key> <value> [--bot <name>] [--wait] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'key', 'value', 'bot', 'wait'],
    positionalArgs: ['key', 'value'],
    notes: [
      ...ACCESS_NOTES,
      'A change that needs approval prints `pending` and returns; Orca applies it when the user approves. --wait holds the command until they answer (up to 15 minutes).',
      'Run it from an agent terminal or a bot chat so Orca can show the approval card there.'
    ],
    examples: [
      'orca settings set agentHub.dockSize small',
      'orca settings set chat.queueFollowUps true'
    ]
  },
  {
    path: ['settings', 'log'],
    summary: 'Show the settings changed from the CLI since Orca started, newest first',
    usage: 'orca settings log [--json]',
    allowedFlags: [...GLOBAL_FLAGS]
  },
  {
    path: ['bot', 'show'],
    summary: 'Show a bot’s model, effort, fast mode, name and whether it is paused',
    usage: 'orca bot show [--bot <name>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'bot'],
    notes: ['Run from a bot’s chat it shows that bot.']
  },
  {
    path: ['bot', 'set'],
    summary: 'Change a bot’s model, effort, fast mode, name or paused state',
    usage:
      'orca bot set [--bot <name>] [--model <id>] [--effort <level>] [--fast|--no-fast] [--name <text>] [--pause|--resume] [--wait] [--json]',
    allowedFlags: [
      ...GLOBAL_FLAGS,
      'bot',
      'model',
      'effort',
      'fast',
      'no-fast',
      'name',
      'pause',
      'resume',
      'wait'
    ],
    booleanFlags: ['fast', 'no-fast', 'pause', 'resume', 'wait'],
    notes: [
      'Run from a bot’s chat it changes that bot only; an agent names the bot with --bot.',
      ...ACCESS_NOTES,
      'A change that needs approval prints `pending`; --wait holds the command until the user answers.'
    ]
  }
]
