import type { CommandSpec } from '../discovery/command-spec'
import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'

const ID_NOTE =
  "<chat-id> is the id `orca bot chats` prints (the chat: prefix is optional). Run from a bot's chat it acts on that bot's chats; --bot names another bot, for your owner only."

const one = (verb: string, summary: string, extra: Partial<CommandSpec> = {}): CommandSpec => ({
  path: ['bot', 'chats', verb],
  summary,
  usage: `orca bot chats ${verb} <chat-id> [--bot <name>] [--json]`,
  allowedFlags: [...GLOBAL_FLAGS, 'bot', 'chat'],
  positionalArgs: ['chat'],
  notes: [ID_NOTE],
  examples: [`orca bot chats ${verb} chat:orca_session_id:2f9e...`],
  ...extra
})

export const BOT_CHATS_MANAGE_SPECS: CommandSpec[] = [
  one(
    'archive',
    'Archive a finished chat: it leaves the sidebar and the default list, and stays restorable',
    {
      notes: [
        ID_NOTE,
        'Reversible, so do it yourself when your owner asks or the chat is clearly finished. A Home Chat is not archived. `orca bot chats --archived` lists them.'
      ]
    }
  ),
  one('unarchive', 'Bring an archived chat (or a snoozed one) back to the list'),
  one('pin', 'Pin a chat so it stays first in the list and the sidebar'),
  one('unpin', 'Remove a chat from the pinned ones'),
  {
    path: ['bot', 'chats', 'rename'],
    summary: 'Give a chat a new title, the one your owner sees in its tab and in the list',
    usage: 'orca bot chats rename <chat-id> --title <text> [--bot <name>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'bot', 'chat', 'title'],
    positionalArgs: ['chat'],
    notes: [ID_NOTE, 'Only a chat that is still open can be renamed.'],
    examples: ['orca bot chats rename chat:orca_session_id:2f9e... --title "Release 1.4 notes"']
  },
  {
    path: ['bot', 'chats', 'tag'],
    summary: 'Add or remove tags on a chat, to find it again with `orca bot chats --tag <tag>`',
    usage:
      'orca bot chats tag <chat-id> [--add <tag>]... [--remove <tag>]... [--bot <name>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'bot', 'chat', 'add', 'remove'],
    positionalArgs: ['chat'],
    repeatableFlags: ['add', 'remove'],
    notes: [ID_NOTE, 'Tags are lowercase words, up to 8 a chat.'],
    examples: ['orca bot chats tag chat:orca_session_id:2f9e... --add billing --add q1']
  },
  {
    path: ['bot', 'chats', 'search'],
    summary: "Search a bot's chats by title and conversation text, and print the ones that match",
    usage: 'orca bot chats search <query> [--bot <name>] [--limit <n>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'bot', 'query', 'limit'],
    positionalArgs: ['query'],
    notes: [
      "Each match starts with the chat's id, which every other `orca bot chats` command takes. Conversation text is searched only when your owner turned session search on."
    ],
    examples: ['orca bot chats search "invoice export"']
  },
  {
    path: ['bot', 'chats', 'tidy'],
    summary: 'List chats idle for a while, or archive them with --apply',
    usage: 'orca bot chats tidy --older-than <30d|12h|2w> [--apply] [--bot <name>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'bot', 'older-than', 'apply'],
    booleanFlags: ['apply'],
    notes: [
      'Without --apply it only lists what it would archive: show your owner that list as a card or a message first, then run it again with --apply once they agree. Home Chats, pinned chats and the chat you run it from are never touched.',
      '`orca bot chats auto-archive --days <n>` makes the same rule run by itself.'
    ],
    examples: [
      'orca bot chats tidy --older-than 30d',
      'orca bot chats tidy --older-than 30d --apply'
    ]
  },
  {
    path: ['bot', 'chats', 'auto-archive'],
    summary: "Show or set a bot's rule that archives chats idle for N days",
    usage: 'orca bot chats auto-archive [--days <n> | --off] [--bot <name>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'bot', 'days', 'off'],
    booleanFlags: ['off'],
    notes: [
      'Set it only when your owner asks. It applies whenever the bot’s chats are listed; archived chats come back with unarchive.'
    ],
    examples: ['orca bot chats auto-archive --days 45']
  },
  {
    path: ['bot', 'chats', 'snooze'],
    summary: 'Archive a chat until a time, and remind the bot in it then',
    usage:
      'orca bot chats snooze <chat-id> --until <ISO time> [--prompt <text>] [--bot <name>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'bot', 'chat', 'until', 'prompt'],
    positionalArgs: ['chat'],
    notes: [
      ID_NOTE,
      'The reminder is a one-time automation that runs in that chat at --until (`orca automations list` shows it); the chat returns to the list then.'
    ],
    examples: [
      'orca bot chats snooze chat:orca_session_id:2f9e... --until 2026-12-14T09:00:00Z --prompt "Check the PR again"'
    ]
  },
  {
    path: ['bot', 'chats', 'handoff'],
    summary: 'Hand a chat over to another bot, with a note and where the chat stands',
    usage: 'orca bot chats handoff <chat-id> --to <bot> [--note <text>] [--bot <name>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'bot', 'chat', 'to', 'note'],
    positionalArgs: ['chat'],
    notes: [
      ID_NOTE,
      'Starts a new chat on the other bot with a handoff mail (the same as `orca orchestration send --to bot:<name> --chat new --type handoff`) that names this chat and quotes its last exchange.'
    ],
    examples: [
      'orca bot chats handoff chat:orca_session_id:2f9e... --to reviewer --note "Needs a security pass"'
    ]
  },
  {
    path: ['bot', 'chats', 'delete'],
    summary:
      'Ask your owner to delete a chat: they get a card, and nothing is deleted until they accept',
    usage: 'orca bot chats delete [<chat-id>] [--reason <text>] [--bot <name>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'bot', 'chat', 'reason'],
    positionalArgs: ['chat'],
    destructive: true,
    notes: [
      "Run it from a bot's chat; the card appears in that chat. With no <chat-id> it asks about the chat you run it from.",
      'A chat with open items, a live worker, an open pull request or a wait is refused and no card is shown. If your owner declines, you are told. Deleting is for good, so prefer archive.'
    ],
    examples: [
      'orca bot chats delete chat:orca_session_id:2f9e... --reason "Duplicate of the release chat"'
    ]
  }
]
