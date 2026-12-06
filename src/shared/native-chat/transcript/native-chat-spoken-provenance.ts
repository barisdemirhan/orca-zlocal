import type { NativeChatMessage } from '../native-chat-types'

/** A provider's committed spoken transcript row. */
export type NativeChatSpokenProvenance = NonNullable<NativeChatMessage['spoken']>
