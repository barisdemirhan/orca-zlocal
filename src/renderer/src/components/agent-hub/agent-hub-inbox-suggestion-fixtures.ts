import type { AgentHubInboxItem } from './agent-hub-inbox-model'

type Extra = {
  title: string
  why: string
  ask: string
  minutesAgo: number
  link?: string
  source?: 'slack' | 'linear' | 'github'
}

/** Mock suggestions (invented names and links) for the Inbox fixtures. */
export function mockSuggestions(
  now: number,
  bot: (name: string) => never
): Record<'Ada' | 'Mira', AgentHubInboxItem[]> {
  const suggestion = (name: string, id: string, extra: Extra): AgentHubInboxItem => {
    const { minutesAgo, ...rest } = extra
    const createdAt = now - minutesAgo * 60_000
    return {
      id,
      senderKey: name,
      side: 'bots',
      kind: 'suggestion',
      since: createdAt,
      payload: {
        type: 'suggestion',
        bot: bot(name),
        suggestion: { id, createdAt, ...rest } as never
      }
    }
  }
  return {
    Ada: [
      suggestion('Ada', 's1', {
        title: 'Archive stale branches',
        why: 'Eleven branches have had no commits for 90 days.\nMost are merged already.',
        ask: 'List the branches idle for 90 days and archive the merged ones.\nShow me the list first.',
        minutesAgo: 25,
        link: 'https://github.com/example/app/branches/stale',
        source: 'github'
      }),
      suggestion('Ada', 's2', {
        title: 'Triage the checkout timeout reports',
        why: 'Three people reported the same timeout in the last two days.',
        ask: 'Group the checkout timeout reports and draft one ticket.',
        minutesAgo: 95,
        link: 'https://example.slack.com/archives/C000/p1',
        source: 'slack'
      }),
      suggestion('Ada', 's3', {
        title: 'Clean the logs',
        why: 'The log folder has grown past 4 GB.',
        ask: 'Rotate and compress the logs older than a week.',
        minutesAgo: 60 * 30
      })
    ],
    Mira: [
      suggestion('Mira', 's4', {
        title: 'Link the roadmap issues to the release notes',
        why: 'Four issues shipped this week without a note.',
        ask: "Match this week's closed issues to the release notes and add the missing entries.",
        minutesAgo: 140,
        link: 'https://linear.app/example/issue/EX-12',
        source: 'linear'
      })
    ]
  }
}
