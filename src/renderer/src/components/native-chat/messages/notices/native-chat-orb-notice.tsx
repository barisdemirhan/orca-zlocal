import { useContext } from 'react'
import { hostCopyStatusRowText } from '@/lib/host-copy/host-copy-text'
import type { Translate } from '@/i18n/use-translate'
import { translate } from '@/i18n/i18n'
import {
  isCodexMcpStartupNotice,
  nativeChatApprovedReviewSummary,
  nativeChatCodexApiErrorSummary,
  nativeChatHookErrorSummary
} from '../../../../../../shared/native-chat/transcript/notices/native-chat-provider-frame-summary'
import { NativeChatPresentationContext } from '../../native-chat-presentation-context'
import { ProviderFrameRow } from '../diagnostics/NativeChatProviderDetails'
import type { NativeChatTextBlock } from '../../../../../../shared/native-chat/native-chat-types'

const HiddenRow = (): null => null

/** The Orb's replacement for a notice row: HiddenRow hides it, undefined leaves the regular row. */
function nativeChatOrbNoticeRow(block: NativeChatTextBlock): React.JSX.Element | undefined {
  if (nativeChatApprovedReviewSummary(block)) {
    return <HiddenRow />
  }
  if (isCodexMcpStartupNotice(block)) {
    return (
      <ProviderFrameRow
        block={block}
        summary={translate(
          'components.native-chat.notices.mcpStartupDetails',
          'MCP connection details'
        )}
      />
    )
  }
  return undefined
}

function nativeChatOrbNoticeText(block: NativeChatTextBlock): string | null {
  return nativeChatHookErrorSummary(block) ?? nativeChatCodexApiErrorSummary(block)
}

/** What the Orb or a host copy says for a notice; undefined `row` leaves the regular row. */
export function useNativeChatOrbNotice(
  block: NativeChatTextBlock,
  t: Translate
): {
  row: React.JSX.Element | undefined
  text: string | null | undefined
} {
  const orb = useContext(NativeChatPresentationContext) === 'orb'
  return {
    row: orb ? nativeChatOrbNoticeRow(block) : undefined,
    text: (orb ? nativeChatOrbNoticeText(block) : null) ?? hostCopyStatusRowText(block, t)
  }
}
