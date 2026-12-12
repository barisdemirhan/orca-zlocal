import type { ReactNode } from 'react'
import {
  NativeChatRoomContext,
  type useNativeChatComposerMentions
} from './native-chat-composer-room'
import { NativeChatBotChatChooserContext } from './native-chat-room-context'
import { NativeChatProjectMentionsContext } from './project-mentions/native-chat-project-mentions-context'

/** What a composer's `@` list and its bot pills read: the room's members, projects and the chat chooser. */
export function NativeChatComposerRoomProvider({
  mentions,
  children
}: {
  mentions: Pick<
    ReturnType<typeof useNativeChatComposerMentions>,
    'roomContext' | 'projectContext' | 'chooser'
  >
  children: ReactNode
}): React.JSX.Element {
  return (
    <NativeChatRoomContext.Provider value={mentions.roomContext}>
      <NativeChatProjectMentionsContext.Provider value={mentions.projectContext}>
        <NativeChatBotChatChooserContext.Provider value={mentions.chooser}>
          {children}
        </NativeChatBotChatChooserContext.Provider>
      </NativeChatProjectMentionsContext.Provider>
    </NativeChatRoomContext.Provider>
  )
}
