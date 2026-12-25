import { useCallback } from 'react'
import { AgentHubPeekBrowser } from './AgentHubPeekBrowser'
import { AgentHubPeekFile } from './AgentHubPeekFile'
import { openAgentHubPeekMarkdownLink } from './agent-hub-peek-markdown-links'
import { fallbackAgentHubPeek } from './agent-hub-peek-routing'
import {
  agentHubPeekTabItem,
  readAgentHubPeekTabs,
  type AgentHubPeekItem,
  type AgentHubPeekTab
} from './agent-hub-peek-store'
import { agentHubPeekPanelId, agentHubPeekTabElementId } from './AgentHubPeekTabStrip'

/** One tab's page or file. It stays mounted behind the others, so switching never reloads it. */
export function AgentHubPeekTabBody({
  tab,
  active,
  inStrip,
  onContentSize
}: {
  tab: AgentHubPeekTab
  active: boolean
  inStrip: boolean
  onContentSize: (item: AgentHubPeekItem, size: { width: number; height: number } | null) => void
}): React.JSX.Element {
  const item = agentHubPeekTabItem(tab)
  const tabId = tab.id
  const onUnavailable = useCallback(() => {
    const current = readAgentHubPeekTabs().find((entry) => entry.id === tabId)
    if (current && agentHubPeekTabItem(current) === item) {
      fallbackAgentHubPeek(tabId, item)
    }
  }, [tabId, item])
  return (
    <div
      id={agentHubPeekPanelId(tabId)}
      {...(inStrip ? { role: 'tabpanel', 'aria-labelledby': agentHubPeekTabElementId(tabId) } : {})}
      inert={!active}
      className={active ? 'relative flex min-h-0 flex-1 flex-col' : 'hidden'}
    >
      {item.content.kind === 'web' ? (
        <AgentHubPeekBrowser
          peekTabId={tabId}
          active={active}
          url={item.content.url}
          hostId={item.content.hostId}
          routeHostId={item.content.routeHostId}
          routingWorktreeId={item.content.routingWorktreeId}
          resolveNameHere={item.content.resolveNameHere}
          onUnavailable={onUnavailable}
        />
      ) : (
        <AgentHubPeekFile
          content={item.content}
          worktreeId={item.worktreeId}
          onOpenLink={(href) => openAgentHubPeekMarkdownLink(item, href)}
          onUnavailable={onUnavailable}
          onContentSize={(size) => onContentSize(item, size)}
        />
      )}
    </div>
  )
}
