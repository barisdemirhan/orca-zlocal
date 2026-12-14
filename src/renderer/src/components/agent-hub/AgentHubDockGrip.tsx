import { GripHorizontal, GripVertical } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import type { AgentHubDockEdge } from '../../../../shared/agent-hub-settings'
import { DockButton } from './AgentHubDockParts'
import { agentHubDockPopoverSide, isHorizontalAgentHubDock } from './agent-hub-dock-geometry'

// Narrow along the edge, as tall as DOCK_BUTTON across it, so the bar keeps its thickness.
const GRIP =
  'grid h-6 w-4 shrink-0 cursor-grab touch-none place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground data-[sliding=true]:cursor-grabbing group-data-[edge=left]/dock:h-4 group-data-[edge=left]/dock:w-6 group-data-[edge=right]/dock:h-4 group-data-[edge=right]/dock:w-6'

/** The handle that slides the unfolded dock along its edge. */
export function AgentHubDockGrip({
  edge,
  sliding,
  gripProps
}: {
  edge: AgentHubDockEdge
  sliding: boolean
  gripProps: React.ComponentProps<'button'>
}): React.JSX.Element {
  const Icon = isHorizontalAgentHubDock(edge) ? GripVertical : GripHorizontal
  return (
    <DockButton
      label={translate('agentHub.dock.dragToMove', 'Drag to move')}
      side={agentHubDockPopoverSide(edge)}
      className={GRIP}
      buttonProps={{ ...gripProps, ...({ 'data-sliding': sliding } as object) }}
    >
      <Icon className="size-3.5" />
    </DockButton>
  )
}
