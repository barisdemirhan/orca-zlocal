// What a bot chat's agent was given, as far as Orca knows: per session, in memory.
import type { BotMemoryTopics } from './bot-turn-memory-update'
import { botMemoryKnown, botTurnFingerprint as fingerprint } from './bot-turn-memory-update'
import type { BotTurnSkills } from './bot-turn-linked-skills'
import type { BotTurnMemorySnapshot } from './bot-turn-memory-receipt'
import type { BotHomeFiles } from './bot-preamble'
import {
  botLaunchedTurnRules,
  type BotLaunchedRules,
  type BotTurnRules
} from './bot-turn-rules-update'

/** Null: the agent's copy is unknown, so the next turn sends the file. */
export type BotTurnGiven = BotTurnSkills & {
  folder: string
  soul: string | null
  memory: string | null
  /** What the agent knows of MEMORY.md (`botMemoryKnown`), so a change sends only its lines; null:
   *  unknown. */
  memoryText: string | null
  /** The last known file versions for the change note when a resume must resend them. */
  lastHad: { soul: string | null; memory: string | null }
  /** memory/ as the agent has seen it; null: unknown, so the next turn takes it as seen. */
  topics: BotMemoryTopics | null
  /** memory/ when the running turn started (its key); null: unchecked. */
  topicsAtStart: string | null
  /** The other chats' section the agent was given (its key); null: none yet. */
  recentChats: string | null
  /** The record's version when `memory` was set: a change since by another writer is outside. */
  memoryRecord: number
  /** MEMORY.md when the running turn started; null: unchecked, so nothing it holds is the turn's. */
  memoryAtStart: string | null
  receiptAtStart: BotTurnMemorySnapshot | null
  /** The journal read through at the last turn end; null before the first. */
  scannedThrough: number | null
  /** Orca's Tools and Rules: the host's now, and what the agent holds. */
  orcaRules: BotTurnRules
  /** The provider conversation the latest launch opened onto; null: unknown. */
  launchContext: BotLaunchContext | null
}

/** Which provider conversation a launch opens onto, and what has reset it (a /clear, a rewind). */
export type BotLaunchContext = { root: string | null; resets: string }

/** A resumed launch onto the conversation an earlier launch here opened: a new conversation's
 *  first launch has no root yet, so any root it then took is its own. */
function sameConversation(before: BotLaunchContext | null, now: BotLaunchContext | null): boolean {
  return (
    before !== null &&
    now !== null &&
    before.resets === now.resets &&
    (before.root === null || before.root === now.root)
  )
}

/** What the agent still holds of its home files when a launch resumes a conversation this host
 *  already gave them: its earlier turns are still in that context. Null: nothing known. */
function resumedKnowledge(
  earlier: BotTurnGiven | undefined,
  launch: { botId: string; folder: string; context: BotLaunchContext | null }
): Pick<
  BotTurnGiven,
  'soul' | 'memory' | 'memoryText' | 'memoryRecord' | 'topics' | 'recentChats'
> | null {
  if (
    !earlier ||
    earlier.botId !== launch.botId ||
    earlier.folder !== launch.folder ||
    !sameConversation(earlier.launchContext, launch.context)
  ) {
    return null
  }
  const { soul, memory, memoryText, memoryRecord, topics, recentChats } = earlier
  return { soul, memory, memoryText, memoryRecord, topics, recentChats }
}

/** What a launch gave its agent: the files when `delivered`, and nothing yet of memory/ or turns.
 *  A resume onto a conversation this host gave them keeps what `earlier` knew, so unchanged files
 *  are not sent again on its next turn. */
export function launchedBotTurnGiven(
  launch: {
    botId: string
    folder: string
    files: BotHomeFiles
    delivered: boolean
    memoryRecord: number
    skillProjects: string | null
    orcaRules: BotLaunchedRules
    context?: BotLaunchContext | null
  },
  earlier?: BotTurnGiven
): BotTurnGiven {
  const { files, delivered } = launch
  const context = launch.context ?? null
  const kept = delivered ? null : resumedKnowledge(earlier, { ...launch, context })
  return {
    botId: launch.botId,
    folder: launch.folder,
    soul: delivered ? fingerprint(files.soul) : null,
    memory: delivered ? fingerprint(files.memory) : null,
    memoryText: delivered ? botMemoryKnown(null, files.memory) : null,
    lastHad: {
      soul: earlier?.soul ?? earlier?.lastHad.soul ?? null,
      memory: earlier?.memory ?? earlier?.lastHad.memory ?? null
    },
    topics: null,
    topicsAtStart: null,
    recentChats: null,
    memoryRecord: launch.memoryRecord,
    memoryAtStart: null,
    receiptAtStart: null,
    scannedThrough: null,
    skillsNow: null,
    skills: fingerprint(null),
    skillProjects: launch.skillProjects,
    orcaRules: botLaunchedTurnRules(launch.orcaRules),
    launchContext: context,
    ...kept
  }
}
