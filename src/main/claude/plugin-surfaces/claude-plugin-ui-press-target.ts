import type {
  AgentSessionPluginNode,
  AgentSessionPluginUiPress
} from '../../../shared/agent-session/plugin-surfaces/agent-session-plugin-surface-wire'
import { isRecord } from './claude-plugin-ui-render-site'
import { clientModulesOf } from './claude-plugin-ui-client-calls'
import { sanitizePluginTree } from './claude-plugin-ui-tree'

const KEPT_DRAWINGS = 3

/** What identifies a pressable element across redraws, since Claude Code renumbers handles on every draw. */
export type PluginPressTarget = {
  plugin: string
  type: string
  text: string
  props: string
  path: string
}

type Pressable = PluginPressTarget & { handle: number }

function nodeText(node: AgentSessionPluginNode | string): string {
  return typeof node === 'string' ? node : (node.children ?? []).map(nodeText).join('')
}

function collectPressables(
  node: AgentSessionPluginNode | string,
  path: string,
  out: Pressable[]
): void {
  if (typeof node === 'string') {
    return
  }
  if (node.press) {
    out.push({
      plugin: node.press.plugin,
      handle: node.press.handle,
      type: node.type,
      text: nodeText(node),
      props: JSON.stringify(node.props ?? {}),
      path
    })
  }
  node.children?.forEach((child, index) => collectPressables(child, `${path}/${index}`, out))
}

function pressables(tree: AgentSessionPluginNode): Pressable[] {
  const out: Pressable[] = []
  collectPressables(tree, '', out)
  return out
}

/** The element a press named, looked up in the trees drawn for that site, newest first. */
export function findPluginPressTarget(
  trees: readonly AgentSessionPluginNode[],
  plugin: string,
  handle: number
): PluginPressTarget | null {
  for (const tree of trees) {
    const hit = pressables(tree).find((node) => node.plugin === plugin && node.handle === handle)
    if (hit) {
      const { handle: _handle, ...target } = hit
      return target
    }
  }
  return null
}

function onlyOne(candidates: Pressable[], path: string): Pressable | null {
  const match =
    candidates.length === 1 ? candidates : candidates.filter((node) => node.path === path)
  return match.length === 1 ? match[0] : null
}

/** The handle the same element carries in a fresh tree; null unless exactly one element matches. */
export function retargetPluginPress(
  tree: AgentSessionPluginNode,
  target: PluginPressTarget
): number | null {
  const looks = pressables(tree).filter(
    (node) =>
      node.plugin === target.plugin && node.type === target.type && node.text === target.text
  )
  const exact = looks.filter((node) => node.props === target.props)
  const hit = exact.length > 0 ? onlyOne(exact, target.path) : onlyOne(looks, target.path)
  return hit?.handle ?? null
}

/** The last few trees drawn at each site, so a press on a drawing a redraw replaced still names its element. */
export class PluginDrawnTrees {
  private readonly trees = new Map<string, AgentSessionPluginNode[]>()

  record(instanceId: string, tree: AgentSessionPluginNode | null): void {
    if (tree) {
      this.trees.set(
        instanceId,
        [tree, ...(this.trees.get(instanceId) ?? [])].slice(0, KEPT_DRAWINGS)
      )
    }
  }

  forget(instanceId?: string): void {
    if (instanceId === undefined) {
      this.trees.clear()
    } else {
      this.trees.delete(instanceId)
    }
  }

  target(press: AgentSessionPluginUiPress): PluginPressTarget | null {
    return findPluginPressTarget(this.trees.get(press.instanceId) ?? [], press.plugin, press.handle)
  }
}

/** Sends a press; when Claude Code refuses a handle a redraw renumbered, presses the same element once more. */
export async function sendPluginPress(
  send: (body: Record<string, unknown>) => Promise<unknown>,
  press: AgentSessionPluginUiPress,
  site: { surface: string; clientId: string; render: Record<string, unknown> },
  target: PluginPressTarget | null
): Promise<unknown> {
  const body = {
    subtype: 'ui_press',
    plugin: press.plugin,
    handle: press.handle,
    ...(press.key ? { key: press.key } : {}),
    surface: site.surface,
    client_id: site.clientId,
    render: site.render
  }
  const reply = await send(body)
  if (!target || (isRecord(reply) && reply.handled === true)) {
    return reply
  }
  const fresh = await send({ subtype: 'ui_render', ...site.render })
  const tree = isRecord(fresh)
    ? sanitizePluginTree(fresh.tree, clientModulesOf(fresh, fresh))
    : null
  const handle = tree ? retargetPluginPress(tree, target) : null
  return handle === null || handle === press.handle ? reply : send({ ...body, handle })
}
