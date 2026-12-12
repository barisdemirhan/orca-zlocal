// A project's workspaces inside the `@` list: the whole project first, then what the filter leaves.
import { ChevronLeft } from 'lucide-react'
import { BotMentionHostText } from '@/components/bots/BotMentionHostBadge'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import type { NativeChatRoomMemberMatch } from '../../../../../shared/native-chat/input/native-chat-room-mentions'
import { folderWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'
import { splitWorktreeId } from '../../../../../shared/worktree/id'
import { Highlighted } from '../NativeChatMentionOption'
import { PickerGroupHeading } from '../NativeChatPickerGroupHeading'
import { PickerOptionButton, PickerStatus } from '../composer/pickers/NativeChatPickerParts'
import type { NativeChatProjectMentions } from './native-chat-project-mentions-context'
import { NativeChatProjectMark, NativeChatWorkspaceIcon } from './NativeChatProjectMentionRow'
import {
  arrangeWorkspaceRows,
  workspaceRowValue,
  type MentionProject,
  type MentionWorkspace
} from './project-mention-list'

export function NativeChatProjectDrill({
  view,
  project,
  filter,
  listboxId,
  activeItemRef
}: {
  view: NativeChatProjectMentions
  project: MentionProject
  filter: string
  listboxId: string
  activeItemRef: React.RefObject<HTMLButtonElement | null>
}): React.JSX.Element {
  const t = useTranslate()
  const { drill } = view
  const { values, matches } = arrangeWorkspaceRows(project, filter)
  const activeIndex = Math.min(drill.activeIndex, values.length - 1)
  const host = view.hostLabels.get(project.hostId)
  const [whole, ...listed] = values
  const option = (value: string, index: number, children: React.ReactNode) => (
    <PickerOptionButton
      key={value}
      id={`${listboxId}-option-${index}`}
      selected={index === activeIndex}
      activeItemRef={activeItemRef}
      onChoose={() => drill.pick(value)}
      onHover={() => drill.setActiveIndex(index)}
    >
      {children}
    </PickerOptionButton>
  )
  return (
    <>
      <div className="sticky -top-1 z-10 -mx-1 -mt-1 mb-1 border-b border-border bg-popover px-1 pt-1">
        <button
          type="button"
          tabIndex={-1}
          onPointerDown={(event) => event.preventDefault()}
          onClick={drill.back}
          aria-label={t(
            'components.native-chat.composer.backToMentions',
            'Back to bots and projects'
          )}
          className="mb-1 flex w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-xs hover:bg-accent hover:text-accent-foreground"
        >
          <ChevronLeft aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
          <NativeChatProjectMark repoId={project.repoId} />
          <span className="min-w-0 truncate font-semibold">{project.name}</span>
          {host ? <BotMentionHostText label={host} /> : null}
          <span className="ml-auto shrink-0 pl-2 text-muted-foreground">
            {t('components.native-chat.composer.escBack', 'Esc back')}
          </span>
        </button>
      </div>
      {option(
        whole,
        0,
        <>
          <NativeChatProjectMark repoId={project.repoId} />
          <span className="shrink-0">
            {t('components.native-chat.composer.wholeProject', 'Whole project')}
          </span>
          <span className="min-w-0 flex-1 truncate text-right font-mono text-2xs text-muted-foreground">
            {project.path}
          </span>
        </>
      )}
      {listed.length > 0 ? <PickerGroupHeading kind="workspaces" /> : null}
      <div className="flex flex-col gap-0.5">
        {listed.map((value, index) => {
          const workspace = project.workspaces.find((item) => workspaceRowValue(item.id) === value)
          return workspace
            ? option(
                value,
                index + 1,
                <WorkspaceRow
                  workspace={workspace}
                  match={matches.find((match) => match.value === value)}
                />
              )
            : null
        })}
      </div>
      {listed.length === 0 ? (
        <PickerStatus>
          {t('components.native-chat.composer.noMatchingWorkspaces', 'No matching workspaces')}
        </PickerStatus>
      ) : null}
      <div aria-live="polite" className="sr-only">
        {t(
          'components.native-chat.composer.projectWorkspaces',
          "{{name}}'s workspaces, {{workspaceCount}}",
          { name: project.name, workspaceCount: listed.length }
        )}
      </div>
    </>
  )
}

function WorkspaceRow({
  workspace,
  match
}: {
  workspace: MentionWorkspace
  match: NativeChatRoomMemberMatch | undefined
}): React.JSX.Element {
  const t = useTranslate()
  const waiting = useAppStore(
    (state) =>
      state.agentStatusByPaneKey.projection.summary(
        splitWorktreeId(workspace.id) ? workspace.id : folderWorkspaceKey(workspace.id)
      ).hasPermission
  )
  return (
    <>
      <NativeChatWorkspaceIcon workspace={workspace} />
      <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
        <span className="min-w-0 truncate">
          <Highlighted text={workspace.name} hits={match?.nameHits} />
        </span>
        {workspace.branch && workspace.branch !== workspace.name ? (
          // Takes only what the name leaves, so a long branch is cut before the name is.
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            {workspace.branch}
          </span>
        ) : null}
        {waiting ? (
          <span className="shrink-0 text-xs text-muted-foreground">
            {t('components.native-chat.composer.agentWaiting', 'agent waiting on you')}
          </span>
        ) : null}
      </span>
    </>
  )
}
