import type { ComponentProps, RefObject } from 'react'
import type { NativeChatStructuredViewProps } from '../native-chat-view-types'
import type { NativeChatStructuredComposerTransport } from '../composer/submit/native-chat-structured-composer-transport'
import { cancelStructuredPrompt } from '../session/structured/writes/native-chat-structured-stop-controls'
import { usePromptsUnanswerable } from '../NativeChatStructuredOrbSlots'
import { NativeChatStructuredPromptCard } from './NativeChatStructuredPromptCard'
import { useStructuredPromptResponseHold } from './use-structured-prompt-response-hold'

type CardProps = ComponentProps<typeof NativeChatStructuredPromptCard>

/** The pane's open prompt card, answering into this chat's session and worktree. */
export function NativeChatStructuredPaneSlotCard({
  pane,
  prompt,
  respond,
  controller,
  transport,
  agentLabel,
  paneKey,
  worktreeId,
  answerInputRef
}: {
  pane: Pick<
    NativeChatStructuredViewProps,
    'target' | 'tabId' | 'sessionId' | 'isVisible' | 'isFocusedGroup'
  >
  prompt: CardProps['prompt']
  respond: Parameters<typeof useStructuredPromptResponseHold>[0]
  controller: Parameters<typeof cancelStructuredPrompt>[0] & {
    prompts: Parameters<typeof usePromptsUnanswerable>[0]
  }
  transport: Pick<NativeChatStructuredComposerTransport, 'send' | 'runtimeEnvironmentId'>
  agentLabel: string
  paneKey: string
  worktreeId: string | null | undefined
  answerInputRef: RefObject<HTMLTextAreaElement | null>
}): React.JSX.Element {
  const unanswerable = usePromptsUnanswerable(controller.prompts)
  const promptResponse = useStructuredPromptResponseHold(respond)
  return (
    <NativeChatStructuredPromptCard
      key={prompt ? `${prompt.itemId}:${prompt.revision}` : undefined}
      prompt={prompt}
      promptResponse={promptResponse}
      awaitingAuthority={controller.awaitingPromptAuthority}
      declineReply={{ send: transport.send, sessionId: pane.sessionId, agentLabel }}
      onCancel={() => cancelStructuredPrompt(controller, prompt)}
      shouldFocus={!unanswerable && pane.isVisible && pane.isFocusedGroup}
      answerInputRef={answerInputRef}
      attachTo={{
        target: pane.target,
        paneKey,
        tabId: pane.tabId,
        worktreeId: worktreeId ?? undefined,
        sessionId: pane.sessionId,
        runtimeEnvironmentId: transport.runtimeEnvironmentId
      }}
    />
  )
}
