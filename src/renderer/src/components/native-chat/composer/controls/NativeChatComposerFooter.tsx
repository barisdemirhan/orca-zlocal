import type { NativeChatStructuredComposerTransport } from '../submit/native-chat-structured-composer-transport'
import { NativeChatComposerDetails } from './NativeChatComposerDetails'
import { NativeChatPluginStatusRow } from './NativeChatPluginStatusRow'

export function NativeChatComposerFooter({
  terminalTabId,
  structuredTransport,
  isWorking,
  details
}: {
  terminalTabId: string
  structuredTransport?: Pick<
    NativeChatStructuredComposerTransport,
    'worktreeId' | 'runtimeEnvironmentId' | 'pluginStatuses' | 'pluginPromptHint' | 'pressPluginUi'
  >
  isWorking?: boolean
  details?: React.ReactNode
}): React.JSX.Element {
  return (
    <>
      {details ?? (
        <NativeChatComposerDetails
          terminalTabId={terminalTabId}
          structuredTransport={structuredTransport}
          isWorking={isWorking}
        />
      )}
      <NativeChatPluginStatusRow
        statuses={structuredTransport?.pluginStatuses}
        hint={structuredTransport?.pluginPromptHint}
        onPress={structuredTransport?.pressPluginUi}
      />
    </>
  )
}
