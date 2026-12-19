// A sent message's project or workspace token, drawn as what was picked.
import { Folder, GitBranch } from 'lucide-react'
import { BotMentionHostText } from '@/components/bots/BotMentionHostBadge'
import { splitProjectMentions } from '../../../../../shared/native-chat/input/project-mention-token'
import { useProjectMentionFace } from './use-project-mention-face'

export function NativeChatProjectMentionChip({
  token,
  className
}: {
  token: string
  className: string
}): React.JSX.Element | null {
  const [mention] = splitProjectMentions(token)
  return mention && typeof mention !== 'string' ? (
    <Chip
      kind={mention.kind}
      id={mention.kind === 'project' ? mention.repoId : mention.workspaceId}
      name={mention.name}
      className={className}
    />
  ) : null
}

function Chip({
  kind,
  id,
  name,
  className
}: {
  kind: 'project' | 'workspace'
  id: string
  name: string
  className: string
}): React.JSX.Element {
  const face = useProjectMentionFace(kind, id, name)
  const Icon = kind === 'workspace' ? GitBranch : Folder
  return (
    <span className={className}>
      <Icon aria-hidden className="mr-1 inline size-3 align-[-1px]" />
      {face.label}
      {face.host ? (
        <span className="ml-1 inline-flex align-baseline font-normal">
          <BotMentionHostText label={face.host} />
        </span>
      ) : null}
    </span>
  )
}
