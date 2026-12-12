import { AgentHubResultReplyInput } from './AgentHubResultReplyInput'
import type { AgentHubInboxItem } from './agent-hub-inbox-model'

function fullMessageOf(entry: AgentHubInboxItem): string | null {
  const { payload } = entry
  if (payload.type !== 'finished') {
    return null
  }
  const message = payload.thread.paneEntry ?? payload.thread.latestEvent?.entry
  return message?.lastAssistantMessageIsToolOutput
    ? null
    : (message?.lastAssistantMessage?.trim() ?? null)
}

/** An opened result: the reply box when asked for, and the agent's whole last message. */
export function AgentHubInboxResultDetail({
  entry,
  replying,
  onReplyDone,
  onReplyCancel
}: {
  entry: AgentHubInboxItem
  replying: boolean
  onReplyDone: () => void
  onReplyCancel: () => void
}): React.JSX.Element {
  const full = fullMessageOf(entry)
  return (
    <>
      {replying && entry.payload.type === 'finished' ? (
        <AgentHubResultReplyInput
          thread={entry.payload.thread}
          onDone={onReplyDone}
          onCancel={onReplyCancel}
        />
      ) : null}
      {full ? <p className="px-2 pb-1 text-[13px] leading-5 text-foreground/85">{full}</p> : null}
    </>
  )
}
