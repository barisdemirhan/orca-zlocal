import { FileText, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BrowserFavicon } from '@/components/browser-pane/describe-page/browser-favicon'
import { translate } from '@/i18n/i18n'
import { AgentHubActionTooltip } from './AgentHubShortcut'
import {
  activateAgentHubPeekTab,
  closeAgentHubPeekTab,
  type AgentHubPeekTab
} from './agent-hub-peek-store'
import { cycleAgentHubPeekTab, openBlankAgentHubPeekTab } from './agent-hub-peek-tab-actions'
import { useAgentHubPeekLiveTab } from './use-agent-hub-peek-live-tab'

export function agentHubPeekTabElementId(tabId: string): string {
  return `agent-hub-${tabId}`
}

export function agentHubPeekPanelId(tabId: string): string {
  return `agent-hub-${tabId}-panel`
}

export function AgentHubPeekNewTabButton(): React.JSX.Element {
  const label = translate('agentHub.peek.newTab', 'New tab')
  return (
    <AgentHubActionTooltip label={label} actionId="tab.newTerminal">
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className="shrink-0 text-muted-foreground hover:text-foreground"
        aria-label={label}
        onClick={openBlankAgentHubPeekTab}
      >
        <Plus />
      </Button>
    </AgentHubActionTooltip>
  )
}

function PeekTab({ tab, active }: { tab: AgentHubPeekTab; active: boolean }): React.JSX.Element {
  const { item, label, faviconUrl, loading } = useAgentHubPeekLiveTab(tab)
  const closeLabel = translate('agentHub.peek.closeTab', 'Close tab')
  return (
    <div
      data-active={active}
      className="group/peek-tab relative flex h-7 max-w-52 min-w-24 items-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground data-[active=true]:bg-accent data-[active=true]:text-foreground"
      onMouseDown={(event) => {
        // Why: a middle press would start autoscroll instead of closing on release.
        if (event.button === 1) {
          event.preventDefault()
        }
      }}
      onAuxClick={(event) => {
        if (event.button === 1) {
          closeAgentHubPeekTab(tab.id)
        }
      }}
    >
      <div
        role="tab"
        id={agentHubPeekTabElementId(tab.id)}
        aria-controls={agentHubPeekPanelId(tab.id)}
        aria-selected={active}
        tabIndex={active ? 0 : -1}
        title={label}
        onClick={() => activateAgentHubPeekTab(tab.id)}
        className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md pl-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {item.content.kind === 'web' ? (
          <BrowserFavicon faviconUrl={faviconUrl} loading={loading} className="size-3.5" />
        ) : (
          <FileText aria-hidden className="size-3.5 shrink-0" />
        )}
        <span className="truncate">{label}</span>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        tabIndex={active ? 0 : -1}
        className="size-5 shrink-0 mr-1 opacity-0 group-hover/peek-tab:opacity-100 group-data-[active=true]/peek-tab:opacity-100 focus-visible:opacity-100"
        aria-label={`${closeLabel}: ${label}`}
        onClick={() => closeAgentHubPeekTab(tab.id)}
      >
        <X className="size-3" />
      </Button>
    </div>
  )
}

/** Shown only from the second tab on; a lone page keeps the whole height. */
export function AgentHubPeekTabStrip({
  tabs,
  activeId
}: {
  tabs: readonly AgentHubPeekTab[]
  activeId: string
}): React.JSX.Element {
  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border px-1.5">
      <div
        role="tablist"
        aria-label={translate('agentHub.peek.tabs', 'Peek tabs')}
        className="flex min-w-0 items-center gap-1 overflow-x-auto scrollbar-none"
        onKeyDown={(event) => {
          const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : null
          if (
            step === null ||
            !(event.target instanceof Element) ||
            !event.target.matches('[role=tab]')
          ) {
            return
          }
          event.preventDefault()
          event.stopPropagation()
          const list = event.currentTarget
          cycleAgentHubPeekTab(step)
          requestAnimationFrame(() =>
            list.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus()
          )
        }}
      >
        {tabs.map((tab) => (
          <PeekTab key={tab.id} tab={tab} active={tab.id === activeId} />
        ))}
      </div>
      <AgentHubPeekNewTabButton />
    </div>
  )
}
