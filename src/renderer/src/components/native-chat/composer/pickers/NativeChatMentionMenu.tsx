// The `@` menu: recent picks, bots, projects and files, or one row opened a level down.
import { memo, useContext, useEffect, useRef, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { useUiLanguageRevision } from '@/i18n/use-ui-language-revision'
import {
  NativeChatMentionOption,
  NativeChatUnavailableMentions,
  groupNativeChatMentionValues,
  nativeChatMentionAnnouncement,
  nativeChatMentionEmptyText,
  nativeChatMentionTitle
} from '../../NativeChatMentionOption'
import { PickerGroupHeading } from '../../NativeChatPickerGroupHeading'
import { NativeChatRoomContext } from '../../native-chat-room-context'
import { NativeChatProjectMentionsContext } from '../../project-mentions/native-chat-project-mentions-context'
import { NativeChatProjectDrill } from '../../project-mentions/NativeChatProjectDrill'
import { NativeChatProjectMentionRow } from '../../project-mentions/NativeChatProjectMentionRow'
import { isMentionRowValue, projectRowValue } from '../../project-mentions/project-mention-list'
import type { NativeChatMentionFiles } from './use-native-chat-mention-files'
import { nativeChatMentionValue } from '../native-chat-composer-types'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import {
  PickerDrillButton,
  PickerListbox,
  PickerOptionButton,
  PickerStatus
} from './NativeChatPickerParts'
import { NativeChatMentionChatList } from './NativeChatMentionChatList'
import { cn } from '@/lib/class-names'

/** Room for every group `@` can show. */
const LIST_HEIGHT = 'calc(var(--spacing) * 74)'

export const NativeChatMentionMenu = memo(function NativeChatMentionMenu({
  mention,
  activeIndex,
  listboxId,
  onChoose,
  onHover
}: {
  mention: NativeChatMentionFiles
  activeIndex: number
  listboxId: string
  onChoose: (path: string) => void
  onHover?: (index: number) => void
}): React.JSX.Element {
  const t = useTranslate()
  useUiLanguageRevision()
  const activeItemRef = useRef<HTMLButtonElement | null>(null)
  const { files } = mention
  const room = useContext(NativeChatRoomContext)
  const selectedIndex = Math.min(activeIndex, files.length - 1)
  const chats = room?.chats
  const projects = useContext(NativeChatProjectMentionsContext)
  const drill = projects?.drill ?? chats?.drill
  const drilled = drill?.open ?? null

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex, mention.files, drilled, drill?.activeIndex])

  // A bot's chats are read once its row has been highlighted or hovered a moment.
  const memberOf = (value: string) =>
    room?.mentions.find((mention) => nativeChatMentionValue(mention) === value) ??
    room?.agents?.find((mention) => nativeChatMentionValue(mention) === value)
  const matchOf = (value: string) => room?.matches?.find((match) => match.value === value)
  const [hovered, setHovered] = useState<string | null>(null)
  const highlighted = memberOf(files[selectedIndex] ?? '')?.id ?? null
  const drilledProject = projects?.projects.find(
    (project) => projectRowValue(project.repoId) === drilled?.id
  )
  const prefetch = chats?.picker.prefetch
  useEffect(() => {
    const botId = hovered ?? highlighted
    if (!prefetch || !botId || drilled) {
      return
    }
    const timer = setTimeout(() => prefetch(botId), BOT_CHATS_PREFETCH_MS)
    return () => clearTimeout(timer)
  }, [prefetch, hovered, highlighted, drilled])

  if (projects && drilled && drilledProject) {
    return (
      <PickerListbox id={listboxId} maxHeight={LIST_HEIGHT}>
        <NativeChatProjectDrill
          view={projects}
          project={drilledProject}
          filter={drilled.filter}
          listboxId={listboxId}
          activeItemRef={activeItemRef}
        />
      </PickerListbox>
    )
  }

  if (chats && drilled) {
    const member = room?.mentions.find((entry) => entry.id === drilled.id)
    const shown =
      chats.picker.shown?.botId === drilled.id
        ? chats.picker.shown
        : {
            botId: drilled.id,
            name: member?.name ?? '',
            avatar: member?.icon,
            chats: { status: 'loading' as const }
          }
    return (
      <PickerListbox id={listboxId}>
        <NativeChatMentionChatList
          shown={shown}
          filter={drilled.filter}
          activeIndex={chats.drill.activeIndex}
          listboxId={listboxId}
          activeItemRef={activeItemRef}
          onPick={(chat) => chats.drill.pick(chat.id)}
          onBack={chats.drill.back}
          onRetry={chats.picker.retry}
        />
      </PickerListbox>
    )
  }

  const statusText =
    files.length > 0
      ? null
      : mention.loading
        ? t('components.native-chat.composer.loadingFiles', 'Loading files...')
        : mention.failed
          ? t('components.native-chat.composer.filesLoadFailed', "Couldn't load files")
          : room?.withFiles && room.unavailable.length > 0
            ? null
            : nativeChatMentionEmptyText(room !== null, room?.query)
  // Recent, bots, this chat's crew agents, projects, then files, each under its heading.
  const grouping = groupNativeChatMentionValues(files, room?.mentions, room?.agents)
  const rows = projects?.rows
  const recent = rows ? rows.recent.length : Math.min(room?.recentCount ?? 0, grouping.bots)
  const bots = rows ? recent + rows.bots.length : grouping.bots
  const agentCount = rows ? 0 : grouping.agentCount
  const agentsEnd = bots + agentCount
  const listed = rows ? bots + rows.projects.length : agentsEnd
  const botRows = files.slice(0, bots).filter((path) => !isMentionRowValue(path)).length
  const projectRows = rows ? listed - botRows : 0
  const fileCount = files.length - listed
  const grouped = room?.withFiles === true && botRows + room.unavailable.length > 0
  const botsHeaded = grouped || agentCount > 0 || recent > 0
  // Paused bots are listed in the Bots group too, so they keep its heading when no other bot matches.
  const pausedListed = grouped && (room?.unavailable.length ?? 0) > 0
  const headed = grouped || agentCount > 0 || (rows !== undefined && listed > 0)
  // With rows that follow the pointer, one highlight moves for all of them.
  const hovering = room !== null || projects !== null
  const option = (path: string, index: number) => {
    const selected = index === selectedIndex
    if (projects && isMentionRowValue(path)) {
      const opens = projects.projects.some(
        (project) => projectRowValue(project.repoId) === path && project.workspaces.length > 0
      )
      const label = t('components.native-chat.composer.workspaces', 'Workspaces')
      return (
        // oxlint-disable-next-line react-doctor/no-array-index-as-key -- a recent project can also be listed under Projects, so its value repeats.
        <div key={`${index}:${path}`} className="relative">
          <PickerOptionButton
            id={`${listboxId}-option-${index}`}
            selected={selected}
            activeItemRef={activeItemRef}
            onChoose={() => onChoose(path)}
            onHover={onHover ? () => onHover(index) : undefined}
          >
            <NativeChatProjectMentionRow
              value={path}
              view={projects}
              match={projects.rows.matches.find((match) => match.value === path)}
              recent={index < recent}
              drillLabel={opens && selected ? label : null}
            />
            {opens ? (
              <span className="sr-only">
                {t('components.native-chat.composer.workspacesHint', 'Right arrow for workspaces')}
              </span>
            ) : null}
          </PickerOptionButton>
          {opens && selected ? (
            <PickerDrillButton label={label} onClick={() => projects.drill.enter(path)} />
          ) : null}
        </div>
      )
    }
    const member = room ? memberOf(path) : undefined
    const opens = member?.id && chats?.picker.offers(member.id) ? member.id : null
    const row = (
      <PickerOptionButton
        key={path}
        id={`${listboxId}-option-${index}`}
        selected={selected}
        activeItemRef={activeItemRef}
        onChoose={() => onChoose(path)}
        onHover={hovering && onHover ? () => onHover(index) : undefined}
        onPointerEnter={member?.id ? () => setHovered(member.id ?? null) : undefined}
        title={room ? nativeChatMentionTitle(path, room.mentions) : undefined}
        // Room for the Chats action; important, as the row's own px-2 comes later in the CSS.
        className={cn(member && 'items-center', opens && '!pr-20')}
      >
        <NativeChatMentionOption
          value={path}
          member={member}
          match={room ? matchOf(path) : undefined}
        />
        {opens ? (
          <span className="sr-only">
            {t('components.native-chat.composer.chatsHint', 'Right arrow for chats')}
          </span>
        ) : null}
      </PickerOptionButton>
    )
    if (!opens || !chats) {
      return row
    }
    // Beside the option, never inside it, so the row stays one list option; → is the keyboard way.
    return (
      <div key={path} className="group/bot-row relative">
        {row}
        <PickerDrillButton
          label={t('components.native-chat.composer.botChats', 'Chats')}
          onClick={() => chats.drill.enter(opens)}
          className={selected ? 'flex' : 'hidden group-hover/bot-row:flex'}
        />
      </div>
    )
  }
  // In a room the polite region counts what Enter can pick.
  return (
    <PickerListbox id={listboxId} maxHeight={hovering ? LIST_HEIGHT : undefined}>
      {recent > 0 ? <PickerGroupHeading kind="recent" /> : null}
      <div className="flex flex-col gap-0.5" onPointerLeave={() => setHovered(null)}>
        {files.slice(0, recent).map(option)}
        {botsHeaded && (bots > recent || pausedListed) ? <PickerGroupHeading kind="bots" /> : null}
        {files.slice(recent, bots).map((path, index) => option(path, index + recent))}
      </div>
      {grouped ? <NativeChatUnavailableMentions room={room} /> : null}
      {agentCount > 0 ? <PickerGroupHeading kind="agents" /> : null}
      <div className="flex flex-col gap-0.5">
        {files.slice(bots, agentsEnd).map((path, index) => option(path, index + bots))}
      </div>
      {listed > agentsEnd ? <PickerGroupHeading kind="projects" /> : null}
      <div className="flex flex-col gap-0.5">
        {files.slice(agentsEnd, listed).map((path, index) => option(path, index + agentsEnd))}
      </div>
      {rows && rows.more > 0 ? (
        <div className="py-1 pr-2 pl-8 text-xs text-muted-foreground">
          {t(
            'components.native-chat.composer.moreProjects',
            '{{count}} more projects · type to search',
            { count: rows.more, defaultValue_one: '{{count}} more project · type to search' }
          )}
        </div>
      ) : null}
      {headed && files.length > listed ? <PickerGroupHeading kind="files" /> : null}
      <div className="flex flex-col gap-0.5">
        {files.slice(listed).map((path, index) => option(path, index + listed))}
      </div>
      {statusText ? (
        <PickerStatus>
          {mention.loading ? <LoadingSpinner className="size-3.5" /> : null}
          {statusText}
        </PickerStatus>
      ) : null}
      <div aria-live="polite" className="sr-only">
        {[
          nativeChatMentionAnnouncement(
            room?.withFiles,
            botRows,
            fileCount,
            statusText,
            mention.loading || mention.failed
          ),
          projectRows > 0
            ? t('components.native-chat.composer.projectCount', '{{count}} projects', {
                count: projectRows,
                defaultValue_one: '{{count}} project'
              })
            : ''
        ]
          .filter(Boolean)
          .join('. ')}
      </div>
    </PickerListbox>
  )
})

/** How long a bot row stays highlighted or hovered before its chats are read. */
const BOT_CHATS_PREFETCH_MS = 150
