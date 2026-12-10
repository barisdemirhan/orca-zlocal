import { translate } from '@/i18n/i18n'
import { AgentHubTabSwitcher } from './AgentHubTabSwitcher'
import type { AgentHubInboxSide } from './agent-hub-inbox-groups'

export function AgentHubInboxSideSwitch({
  side,
  botAsks,
  agentAsks,
  onChoice
}: {
  side: AgentHubInboxSide
  botAsks: number
  agentAsks: number
  onChoice: (side: AgentHubInboxSide) => void
}): React.JSX.Element {
  return (
    <div className="flex w-fit max-w-full">
      <AgentHubTabSwitcher<AgentHubInboxSide>
        tabs={[
          { value: 'bots', label: translate('agentHub.inbox.side.bots', 'Bots') },
          { value: 'agents', label: translate('agentHub.inbox.side.agents', 'Agents') }
        ]}
        value={side}
        counts={{ bots: botAsks, agents: agentAsks }}
        onChange={onChoice}
        focusIdPrefix="agent-hub-inbox-source"
        ariaLabel={translate('agentHub.inbox.source', 'Inbox source')}
      />
    </div>
  )
}
