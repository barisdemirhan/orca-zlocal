import { useEffect, useRef } from 'react'
import { openAgentHubOrb } from './agent-hub-orb-open'
import { useAgentHubOrbPanel } from './agent-hub-orb-panel-store'
import { useAgentHubOrbBot } from './use-agent-hub-orb-bot'

/** While the Orb is open, moves it to the Orb bot's own Home chat when the bot changes, and starts a
 *  new conversation when that bot's agent, model or approvals change. */
export function useAgentHubOrbBotFollow(open: boolean): void {
  const bot = useAgentHubOrbBot()
  const selection = bot
    ? JSON.stringify([bot.id, bot.agent, bot.launch?.model, bot.permissionMode])
    : null
  const observed = useRef(selection)
  const generation = useRef(0)
  const pending = useRef(Promise.resolve())
  useEffect(() => {
    const changed = observed.current !== selection
    observed.current = selection
    const issued = ++generation.current
    if (!changed || !open || selection === null) {
      return
    }
    // Model text edits settle before asking the host to replace an idle conversation.
    let active = true
    const timer = setTimeout(() => {
      pending.current = pending.current.then(async () => {
        if (!active || issued !== generation.current || !useAgentHubOrbPanel.getState().session) {
          return
        }
        await openAgentHubOrb(undefined, true)
      })
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [selection, open])
}
