import {
  AGENT_STATUS_TOOL_INPUT_MAX_LENGTH,
  normalizeInteractivePromptField,
  normalizeOptionalField
} from './agent-status-field-normalization'

/** The question or permission prompt a pane was showing when it was put to sleep. */
export type AgentSleptPrompt = {
  toolName?: string
  toolInput?: string
  interactivePrompt?: string
  savedAt: number
}

export function normalizeSleptPromptField(
  value: unknown,
  limits: { toolName: number; interactivePrompt: number }
): AgentSleptPrompt | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined
  }
  const obj = value as Record<string, unknown>
  if (typeof obj.savedAt !== 'number' || !Number.isFinite(obj.savedAt) || obj.savedAt <= 0) {
    return undefined
  }
  const toolName = normalizeOptionalField(obj.toolName, limits.toolName)
  const toolInput = normalizeOptionalField(obj.toolInput, AGENT_STATUS_TOOL_INPUT_MAX_LENGTH)
  const interactivePrompt = normalizeInteractivePromptField(
    obj.interactivePrompt,
    limits.interactivePrompt
  )
  if (!toolName && !toolInput && !interactivePrompt) {
    return undefined
  }
  return {
    ...(toolName ? { toolName } : {}),
    ...(toolInput ? { toolInput } : {}),
    ...(interactivePrompt ? { interactivePrompt } : {}),
    savedAt: obj.savedAt
  }
}
