import { useMemo } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { NativeChatPickerMenu } from './NativeChatAutocompleteMenus'
import { NativeChatMentionMenu } from './NativeChatMentionMenu'
import { BotAvatarTile } from '../../../bots/avatars/BotAvatar'
import { NativeChatRoomContext } from '../../native-chat-room-context'
import { NativeChatProjectMentionsContext } from '../../project-mentions/native-chat-project-mentions-context'
import { NativeChatProjectMentionChip } from '../../project-mentions/NativeChatProjectMentionChip'
import {
  arrangeMentionRows,
  arrangeWorkspaceRows,
  projectRowValue,
  type MentionProject
} from '../../project-mentions/project-mention-list'
import { nativeChatPromptPills } from '../editor/native-chat-prompt-document'
import { promptTextContent } from '../editor/native-chat-prompt-document-text'
import { nativeChatAppearanceStyle } from '../../appearance/native-chat-appearance-style'

function CommandMenu({ invertedAccent = false }: { invertedAccent?: boolean }) {
  return (
    <div
      className="native-chat-appearance bg-chat-canvas p-4 pt-40"
      style={{
        ...nativeChatAppearanceStyle({}),
        ...(invertedAccent
          ? { '--accent': 'var(--foreground)', '--accent-foreground': 'var(--background)' }
          : {})
      }}
    >
      <div className="relative h-6">
        <NativeChatPickerMenu
          autocomplete={{
            mode: 'slash',
            query: '',
            triggerKey: '/:0',
            prefix: '/',
            dispatchable: true,
            grouped: false,
            commandsEnabled: true,
            skillsEnabled: true,
            skillStatus: 'ready',
            items: [
              {
                kind: 'command',
                id: 'compact',
                name: 'compact',
                token: '/compact',
                description: 'Summarize conversation context',
                argumentHint: '<instructions>',
                skillCollision: false
              },
              {
                kind: 'command',
                id: 'clear',
                name: 'clear',
                token: '/clear',
                description: 'Clear conversation context',
                skillCollision: false
              },
              {
                kind: 'skill',
                id: 'skill:demo',
                name: 'demo',
                token: '/demo',
                description: 'Plan or implement a change',
                argumentHint: '[plan|implement] [ref ...]',
                sources: []
              },
              {
                kind: 'skill',
                id: 'skill:cartographer',
                name: 'cartographer',
                token: '/cartographer',
                displayName: 'Картограф',
                description: 'Map the codebase',
                sources: []
              }
            ]
          }}
          activeIndex={0}
          listboxId="command-menu"
          onChoose={() => {}}
          onRetry={() => {}}
        />
      </div>
    </div>
  )
}

export const standard = defineFixture({ width: 560, render: () => <CommandMenu /> })

export const invertedAccent = defineFixture({
  width: 560,
  render: () => <CommandMenu invertedAccent />
})

const workspace = (id: string, name: string, branch: string | null = name) => ({
  id,
  name,
  branch,
  usedAt: 0
})

const project = (
  repoId: string,
  workspaces: MentionProject['workspaces'],
  extra: Partial<MentionProject> = {}
): MentionProject => ({
  repoId,
  name: repoId,
  path: `~/code/${repoId}`,
  folder: false,
  hostId: 'local',
  usedAt: 0,
  workspaces,
  ...extra
})

const PROJECTS: MentionProject[] = [
  project(
    'northwind-api',
    [
      workspace('w-main', 'main'),
      workspace('w-invoices', 'invoice-tests'),
      workspace('w-export', 'csv export', 'sample/csv-export-with-a-long-branch-name')
    ],
    { hostId: 'ssh:devbox' }
  ),
  project('garden-planner', [workspace('w-garden', 'main')]),
  project('sample-notes', [], { folder: true }),
  project('atlas-tiles', [workspace('w-atlas', 'main')]),
  project('route-sketcher', [])
]

const MEMBERS = ['Garden', 'Compass'].map((name) => ({
  name,
  icon: <BotAvatarTile src={null} fallback="🌱" className="size-4.5 shrink-0" />,
  detail: 'Reviews changes in the sample project.'
}))

const FILES = ['src/app/server.ts', 'docs/north-star.md']

const noop = (): void => {}

function ProjectMenu({
  query = '',
  drillFilter
}: {
  query?: string
  drillFilter?: string
}): React.JSX.Element {
  const rows = useMemo(
    () => arrangeMentionRows(MEMBERS, PROJECTS, query, ['project:garden-planner']),
    [query]
  )
  const drilled = drillFilter === undefined ? null : PROJECTS[0]
  const needle = query.toLowerCase()
  const files = [
    ...rows.recent,
    ...rows.bots,
    ...rows.projects,
    ...FILES.filter((path) => path.includes(needle))
  ]
  const room = useMemo(
    () => ({
      replies: null,
      mentions: MEMBERS,
      withFiles: true,
      unavailable: [],
      matches: rows.matches,
      query
    }),
    [rows, query]
  )
  const view = useMemo(
    () => ({
      projects: PROJECTS,
      chatRepoId: 'northwind-api',
      hostLabels: new Map([['ssh:devbox' as const, 'devbox']]),
      rows: drilled
        ? { ...rows, matches: arrangeWorkspaceRows(drilled, drillFilter ?? '').matches }
        : rows,
      drill: {
        open: drilled ? { id: projectRowValue(drilled.repoId), filter: drillFilter ?? '' } : null,
        parent: null,
        activeIndex: 1,
        setActiveIndex: noop,
        enter: noop,
        back: noop,
        pick: noop,
        onKey: () => false
      }
    }),
    [rows, drilled, drillFilter]
  )
  return (
    <div
      className="native-chat-appearance bg-background px-4 pb-4"
      style={{ ...nativeChatAppearanceStyle({}), paddingTop: 440 }}
    >
      <NativeChatRoomContext.Provider value={room}>
        <NativeChatProjectMentionsContext.Provider value={view}>
          <div className="relative">
            <NativeChatMentionMenu
              mention={{ files, loading: false, failed: false }}
              activeIndex={files.indexOf(rows.projects[0])}
              listboxId="project-mentions"
              onChoose={noop}
              onHover={noop}
            />
            <div className="h-10 rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground">
              ask @{query}
            </div>
          </div>
        </NativeChatProjectMentionsContext.Provider>
      </NativeChatRoomContext.Provider>
    </div>
  )
}

const menu = (props: { query?: string; drillFilter?: string }, width = 560) =>
  defineFixture({ width, render: () => <ProjectMenu {...props} /> })

export const projectsBare = menu({})
export const projectsTyped = menu({ query: 'north' })
export const projectDrill = menu({ drillFilter: '' })
export const projectDrillNarrow = menu({ drillFilter: 'csv' }, 360)

const TOKENS = [
  '[Project: northwind-api](project:northwind-api)',
  '[Workspace: invoice-tests](workspace:northwind-api%3A%3A%2Fsample%2Finvoice-tests)'
]

function Pills(): React.JSX.Element {
  const editor = useEditor({
    extensions: [StarterKit, ...nativeChatPromptPills],
    content: promptTextContent(`Compare ${TOKENS[0]} with ${TOKENS[1]} please`)
  })
  return (
    <div className="native-chat-appearance space-y-3 bg-chat-canvas p-4 text-sm text-foreground">
      <EditorContent editor={editor} />
      <p>
        {TOKENS.map((token) => (
          <NativeChatProjectMentionChip key={token} token={token} className="mr-2 font-medium" />
        ))}
      </p>
    </div>
  )
}

export const projectPills = defineFixture({
  width: 560,
  store: {
    repos: [
      {
        id: 'northwind-api',
        path: '/sample/northwind-api',
        displayName: 'northwind-api',
        badgeColor: '',
        addedAt: 0,
        connectionId: 'devbox'
      }
    ]
  },
  render: () => <Pills />
})
