import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { Folder, GitBranch } from 'lucide-react'
import { BotMentionHostText } from '@/components/bots/BotMentionHostBadge'
import { useProjectMentionFace } from '../../project-mentions/use-project-mention-face'
import { NativeChatPromptPill } from './NativeChatPromptPill'

/** A project or workspace picked under `@`: its icon, name and, on another computer, the host. */
export function NativeChatProjectMentionPill({ node, selected }: NodeViewProps): React.JSX.Element {
  const kind = node.attrs.kind === 'workspace' ? 'workspace' : 'project'
  const id = String(node.attrs.id)
  const face = useProjectMentionFace(kind, id, String(node.attrs.name))
  return (
    <NodeViewWrapper
      as="span"
      className="inline"
      contentEditable={false}
      data-native-chat-project-mention={id}
    >
      <NativeChatPromptPill
        icon={kind === 'workspace' ? GitBranch : Folder}
        label={face.label}
        spokenLabel={face.spoken}
        title={face.host ? `${face.label} · ${face.host}` : face.label}
        selected={selected}
        trailing={face.host ? <BotMentionHostText label={face.host} /> : null}
      />
    </NodeViewWrapper>
  )
}
