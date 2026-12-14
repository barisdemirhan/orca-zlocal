import type { RuntimeStore } from '../../runtime/construction/runtime-store-contract'
import type { AgentHubOrbBotChats } from './agent-hub-orb-bot-session'
import { AgentHubOrbSessionManager } from './agent-hub-orb-session-manager'
import type { OrbRuntime } from './agent-hub-orb-runtime'

/** The runtime's Orb: stops its chat when Agent Hub turns off. Its agent, model and access are its bot's own. */
export function createAgentHubOrbSessionManager(
  runtime: OrbRuntime,
  store: Pick<RuntimeStore, 'getSettings' | 'updateSettings' | 'onSettingsChanged'> | null,
  resolveDirectory?: () => Promise<string>,
  botChats?: AgentHubOrbBotChats
): AgentHubOrbSessionManager {
  const manager = new AgentHubOrbSessionManager(
    runtime,
    () => store?.getSettings?.() ?? {},
    (cwd) => {
      if (!store?.updateSettings) {
        throw new Error('runtime_unavailable')
      }
      store.updateSettings({ agentHubOrbCwd: cwd }, { notifyListeners: true })
    },
    resolveDirectory,
    botChats
  )
  let enabled = runtime.isAgentHubEnabled()
  store?.onSettingsChanged?.(() => {
    const nextEnabled = runtime.isAgentHubEnabled()
    const disabled = enabled && !nextEnabled
    enabled = nextEnabled
    if (disabled) {
      void manager.close().catch((error: unknown) => {
        console.warn('Could not stop Orb after its settings changed', error)
      })
    }
  })
  return manager
}
