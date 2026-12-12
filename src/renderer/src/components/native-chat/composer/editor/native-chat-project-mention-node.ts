import { Node, ReactNodeViewRenderer } from '@tiptap/react'
import { PROJECT_MENTION_NODE } from './native-chat-prompt-document-text'
import { NativeChatProjectMentionPill } from './NativeChatProjectMentionPill'

/** A project or workspace picked under `@`; the text stays its token. */
export const NativeChatProjectMention = Node.create({
  name: PROJECT_MENTION_NODE,
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addNodeView: () => ReactNodeViewRenderer(NativeChatProjectMentionPill),
  addAttributes: () => ({
    token: { default: '' },
    kind: { default: 'project' },
    id: { default: '' },
    name: { default: '' }
  }),
  renderText: ({ node }) => String(node.attrs.token),
  renderHTML: ({ node }) => [
    'span',
    { 'data-native-chat-project-mention': node.attrs.id },
    String(node.attrs.token)
  ]
})
