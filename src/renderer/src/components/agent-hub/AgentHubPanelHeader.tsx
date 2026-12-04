import { X } from 'lucide-react'
import { translate } from '@/i18n/i18n'
import { AgentHubSettingsButton } from './AgentHubSettingsButton'
import { HubNestedCount } from './AgentHubSectionHeader'
import { AgentHubShortcutsButton } from './AgentHubShortcutsDialog'
import { AgentHubTabSwitcher } from './AgentHubTabSwitcher'
import type { AgentHubInboxModel } from './agent-hub-inbox-model'
import type { AgentHubTab } from './agent-hub-keys'

export function AgentHubPanelHeader({
  tab,
  tabOptions,
  counts,
  nestedWorking,
  inbox,
  onTab,
  onClose
}: {
  tab: AgentHubTab
  tabOptions: readonly { value: AgentHubTab; label: string }[]
  counts: Record<AgentHubTab, number>
  nestedWorking: number
  inbox: AgentHubInboxModel
  onTab: (tab: AgentHubTab) => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-3 pt-3.5 pr-3.5 pb-2.5 pl-4.5">
      <h2 className="shrink-0 text-sm font-semibold">{translate('agentHub.title', 'Agents')}</h2>
      <AgentHubTabSwitcher
        tabs={tabOptions}
        value={tab}
        onChange={onTab}
        askValue={inbox.counts.inbox > 0 ? 'inbox' : undefined}
        counts={{
          ...counts,
          running: (
            <>
              {counts.running}
              <HubNestedCount value={nestedWorking} />
            </>
          )
        }}
      />
      <AgentHubShortcutsButton />
      <AgentHubSettingsButton onOpened={onClose} />
      <button
        type="button"
        tabIndex={-1}
        aria-label={translate('agentHub.close', 'Close (esc)')}
        onClick={onClose}
        className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}
