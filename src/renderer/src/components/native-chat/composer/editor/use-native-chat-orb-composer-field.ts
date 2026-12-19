import { useContext } from 'react'
import {
  AgentHubOrbComposerContext,
  useAgentHubOrbComposerDictation
} from '../../../agent-hub/agent-hub-orb-composer'
import { useAgentHubOrbVoiceContext } from '../../../agent-hub/agent-hub-orb-voice-context'
import { agentHubOrbVoiceNotice } from '../../../agent-hub/agent-hub-orb-voice-state'

/** What the Orb changes about the composer box: dictation lock, live voice holding the input, and its notice. */
export function useNativeChatOrbComposerField(): {
  orbTabId: string | null
  dictationLocked: boolean
  voiceHoldsInput: boolean
  voiceNotice: string | null
} {
  const orbTabId = useContext(AgentHubOrbComposerContext)
  const { phase: dictationPhase } = useAgentHubOrbComposerDictation()
  const voice = useAgentHubOrbVoiceContext()
  return {
    orbTabId,
    dictationLocked: dictationPhase !== null,
    voiceHoldsInput: voice.controller !== null && !voice.snapshot.textMode,
    voiceNotice: orbTabId ? (agentHubOrbVoiceNotice(voice.snapshot) ?? null) : null
  }
}
