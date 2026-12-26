import type { ReactNode } from 'react'

/** The Orb's live-voice notice above the composer card. */
export function NativeChatOrbVoiceNotice({
  text
}: {
  text: string | null
}): React.JSX.Element | null {
  return text ? (
    <p role="status" className="mb-1.5 text-xs text-chat-foreground-faint">
      {text}
    </p>
  ) : null
}

/** Freezes the composer's input area while the Orb dictates into it. */
export function NativeChatDictationLock({
  locked,
  className,
  children
}: {
  locked: boolean
  className?: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <div inert={locked} data-native-chat-dictation-lock={locked || undefined} className={className}>
      {children}
    </div>
  )
}
