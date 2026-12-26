import { memo, useMemo, type ComponentProps } from 'react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import type { NativeChatStructuredComposerTransport } from '../submit/native-chat-structured-composer-transport'
import { NativeChatComposerWorkspace } from './NativeChatComposerWorkspace'
import { NativeChatPluginStatusRow } from './NativeChatPluginStatusRow'

type PluginTransport = Pick<
  NativeChatStructuredComposerTransport,
  'pluginStatuses' | 'pluginPromptHint' | 'pressPluginUi'
>
type WorkspaceProps = ComponentProps<typeof NativeChatComposerWorkspace> & {
  structuredTransport?: PluginTransport
}

// Session updates replace the transport even when the workspace stays the same.
export function useWorkspaceProps(
  terminalTabId: string,
  transport: WorkspaceProps['structuredTransport'],
  isWorking: boolean
): WorkspaceProps {
  const structured = transport !== undefined
  const { worktreeId, runtimeEnvironmentId, pendingCreationId } = transport ?? {}
  const { pluginStatuses, pluginPromptHint, pressPluginUi } = transport ?? {}
  return useMemo(
    () => ({
      terminalTabId,
      isWorking,
      structuredTransport: structured
        ? {
            worktreeId,
            runtimeEnvironmentId: runtimeEnvironmentId ?? null,
            pendingCreationId,
            pluginStatuses,
            pluginPromptHint,
            pressPluginUi
          }
        : undefined
    }),
    [
      terminalTabId,
      isWorking,
      structured,
      worktreeId,
      runtimeEnvironmentId,
      pendingCreationId,
      pluginStatuses,
      pluginPromptHint,
      pressPluginUi
    ]
  )
}

// Plugin statuses ride with the details so every footer that shows them (bot Orb included) gets the row.
export const NativeChatComposerDetails = memo(function NativeChatComposerDetails(
  props: WorkspaceProps
): React.JSX.Element | null {
  const shown = useAppStoreKey(
    'settings',
    (settings) => settings?.nativeChatComposerDetails === true
  )
  const plugins = props.structuredTransport
  return (
    <>
      {shown ? <NativeChatComposerWorkspace {...props} /> : null}
      <NativeChatPluginStatusRow
        statuses={plugins?.pluginStatuses}
        hint={plugins?.pluginPromptHint}
        onPress={plugins?.pressPluginUi}
      />
    </>
  )
})
