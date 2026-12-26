import { AGENT_HUB_ORB_TINTS, type AgentHubOrbTint } from './agent-hub-orb-identity'

/** Each Orb tint's swatch in the bot avatar picker. */
const TINT_AVATAR_COLORS: Record<AgentHubOrbTint, string> = {
  silver: '#ffffff',
  teal: '#b5e3d8',
  emerald: '#c5dfb5',
  violet: '#c9b8e8',
  rose: '#f4c4cf'
}

export function agentHubOrbTintAvatarColor(tint: AgentHubOrbTint): string {
  return TINT_AVATAR_COLORS[tint]
}

function rgb(hex: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{6})$/i.exec(hex)
  const value = match ? Number.parseInt(match[1]!, 16) : null
  return value === null ? null : [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

/** The Orb's idle tint for its bot's colour: the nearest tint swatch, silver for no or an unreadable colour. */
export function agentHubOrbTintOfAvatarColor(color: string | null | undefined): AgentHubOrbTint {
  const own = color ? rgb(color) : null
  if (!own) {
    return 'silver'
  }
  let best: AgentHubOrbTint = 'silver'
  let bestDistance = Number.POSITIVE_INFINITY
  for (const tint of AGENT_HUB_ORB_TINTS) {
    const swatch = rgb(TINT_AVATAR_COLORS[tint])!
    const distance = own.reduce((sum, channel, i) => sum + (channel - swatch[i]!) ** 2, 0)
    if (distance < bestDistance) {
      best = tint
      bestDistance = distance
    }
  }
  return best
}
