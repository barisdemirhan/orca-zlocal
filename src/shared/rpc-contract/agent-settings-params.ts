import * as z from 'zod'
import { AGENT_SETTINGS_GROUPS } from '../agent-settings-access/agent-settings-access'
import { lazyZodSchema } from '../schema/lazy-zod-schema'

const identity = () => z.string().trim().min(1).max(512)
/** The host verifies the calling chat itself; these only help it place the approval card. */
const callerFields = () => ({
  botId: identity().optional(),
  callerTerminalHandle: identity().optional(),
  callerPaneKey: identity().optional(),
  callerSessionId: identity().optional()
})

export const AgentSettingsList = lazyZodSchema(() =>
  z.object({ writable: z.boolean().optional(), ...callerFields() })
)

export const AgentSettingsGet = lazyZodSchema(() =>
  z.object({ key: z.string().trim().min(1).max(128), ...callerFields() })
)

export const AgentSettingsSet = lazyZodSchema(() =>
  z.object({
    changes: z
      .array(
        z.object({
          key: z.string().trim().min(1).max(128),
          value: z.union([z.string().max(1024), z.number(), z.boolean(), z.null()])
        })
      )
      .min(1)
      .max(20),
    wait: z.boolean().optional(),
    ...callerFields()
  })
)

export const AgentSettingsUndo = lazyZodSchema(() =>
  z.object({ id: z.string().trim().min(1).max(128) })
)

export const AgentSettingsRevokeAllowance = lazyZodSchema(() =>
  z.object({
    botId: z.string().trim().min(1).max(512),
    group: z.enum(AGENT_SETTINGS_GROUPS)
  })
)
