import type { ComponentProps } from 'react'
import { NativeChatImageAttachmentPreview } from './NativeChatImageAttachmentPreview'

type PreviewProps = ComponentProps<typeof NativeChatImageAttachmentPreview>

/** The message box's row of attached images, numbered in a structured chat. */
export function NativeChatComposerImageRow({
  attachments,
  numbered,
  ...preview
}: Omit<PreviewProps, 'attachment' | 'number'> & {
  attachments: readonly PreviewProps['attachment'][]
  numbered: boolean
}): React.JSX.Element | null {
  if (attachments.length === 0) {
    return null
  }
  return (
    <div
      data-native-chat-composer-attachments=""
      className="mb-2 flex w-full flex-wrap gap-2 px-1 pt-1.5"
    >
      {attachments.map((attachment, index) => (
        <NativeChatImageAttachmentPreview
          key={attachment.id}
          {...preview}
          attachment={attachment}
          number={numbered ? index + 1 : undefined}
        />
      ))}
    </div>
  )
}
