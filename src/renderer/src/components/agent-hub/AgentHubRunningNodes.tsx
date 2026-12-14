import { translate } from '@/i18n/i18n'
import { SubagentRow } from './AgentHubChildGroup'
import { HubCollapse } from './AgentHubFold'
import type { AgentHubThreadActions } from './AgentHubPanelSections'
import { AgentHubRunningRow } from './AgentHubRunningRow'
import type { AgentHubRunningNode } from './agent-hub-running-model'
import { agentHubRunningParentFoldKey } from './agent-hub-running-nav'
import { toggleAgentHubRunningFold } from './agent-hub-running-fold'

/** A card's agents, each parent's workers and subagents indented under it. */
export function AgentHubRunningNodes({
  nodes,
  inBot,
  closed,
  now,
  actions
}: {
  nodes: readonly AgentHubRunningNode[]
  inBot: boolean
  closed: ReadonlySet<string>
  now: number
  actions: AgentHubThreadActions
}): React.JSX.Element {
  return (
    <>
      {nodes.map((node) => {
        const foldKey = agentHubRunningParentFoldKey(node.thread.paneKey)
        const parent = node.workers.length + node.subagents.length > 0
        const open = !closed.has(foldKey)
        return (
          <div key={node.thread.paneKey}>
            <AgentHubRunningRow
              node={node}
              inBot={inBot}
              fold={
                parent ? { open, onToggle: () => toggleAgentHubRunningFold(foldKey, open) } : null
              }
              now={now}
              actions={actions}
            />
            {parent ? (
              <HubCollapse open={open}>
                <div className="ml-3.5 border-l border-foreground/[0.08] pl-1">
                  <AgentHubRunningNodes
                    nodes={node.workers}
                    inBot={inBot}
                    closed={closed}
                    now={now}
                    actions={actions}
                  />
                  {node.subagents.map((sub) => (
                    <SubagentRow
                      key={sub.id}
                      row={sub}
                      now={now}
                      tag={translate('agentHub.running.subagentTag', 'subagent')}
                      onOpen={() => actions.onOpen(node.thread)}
                    />
                  ))}
                </div>
              </HubCollapse>
            ) : null}
          </div>
        )
      })}
    </>
  )
}
