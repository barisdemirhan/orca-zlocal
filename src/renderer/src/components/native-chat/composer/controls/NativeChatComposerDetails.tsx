import { memo, type ComponentProps } from 'react'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import type { NativeChatStructuredComposerTransport } from '../submit/native-chat-structured-composer-transport'
import { NativeChatComposerWorkspace } from './NativeChatComposerWorkspace'
import { NativeChatPluginStatusRow } from './NativeChatPluginStatusRow'

type PluginTransport = Pick<
  NativeChatStructuredComposerTransport,
  'pluginStatuses' | 'pluginPromptHint' | 'pressPluginUi'
>

// Plugin statuses ride with the details so every footer that shows them (bot Orb included) gets the row.
export const NativeChatComposerDetails = memo(function NativeChatComposerDetails(
  props: ComponentProps<typeof NativeChatComposerWorkspace> & {
    structuredTransport?: PluginTransport
  }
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
