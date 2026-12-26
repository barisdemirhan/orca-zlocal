import { takePendingChatPaneFlash } from '@/components/terminal-pane/input/focus/focused-pane-rim-flash'
import { AgentHubOrbSessionOperationGuard } from '../../../agent-hub/AgentHubOrbOperationOverlay'
import { Activity, memo, Suspense, useCallback, useMemo } from 'react'
import { lazyWithRetry as lazy } from '@/app-shell/startup/lazy-with-retry'
import { useAppStore } from '@/store'
import {
  structuredAgentSessionOwnerForTab,
  structuredAgentSessionTargetForHost
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { ActivityPortalContainer } from '@/components/ui/activity-portal-container'
import { RetainedPaneHost } from '../../../tab-group/retained-pane/RetainedPaneHost'
import { PaneCard } from '../../../tab-group/panel/PaneCard'
import { NativeChatComposerEditorOwner } from '../../composer/editor/native-chat-composer-editor-owner'
import { NativeChatHostOutageOwner } from '../../host-access/native-chat-host-outage-owner'
import { NativeChatPaneLifetime } from '../ownership/native-chat-pane-lifetime'
import { useAgentHubChatDestination } from '../../../agent-hub/agent-hub-chat-destinations'
import { useAgentHubOrbPanel } from '../../../agent-hub/agent-hub-orb-panel-store'
import { AgentHubOrbComposerContext } from '../../../agent-hub/agent-hub-orb-composer'
import { NativeChatPresentationContext } from '../../native-chat-presentation-context'
import {
  AgentHubOrbVoiceContext,
  useRegisteredAgentHubOrbVoice
} from '../../../agent-hub/agent-hub-orb-voice-context'
import { structuredAgentSessionHostKey } from '@/runtime/native-chat/host-capabilities/structured-agent-session-host-capability'
import { NativeChatViewTabContext } from '../ownership/native-chat-view-memory'
import type { StructuredAgentSessionTab } from './native-chat-surface-slots'

const NativeChatView = lazy(() => import('../../NativeChatView'))

export const NativeChatSurfaceMount = memo(function NativeChatSurfaceMount({
  tab,
  groupId,
  isActive,
  isFocusedGroup,
  preparingHandoff,
  hasSplitGroups,
  onFocusOwningGroup
}: {
  tab: StructuredAgentSessionTab
  groupId: string | undefined
  isActive: boolean
  isFocusedGroup: boolean
  preparingHandoff: boolean
  hasSplitGroups: boolean
  onFocusOwningGroup: ((groupId: string) => void) | undefined
}): React.JSX.Element | null {
  // Resolve from the tab’s recorded host because workspace ids can collide across hosts.
  const owner = useAppStore((state) => structuredAgentSessionOwnerForTab(state, tab))
  const target = useMemo(() => structuredAgentSessionTargetForHost(owner), [owner])
  const voice = useRegisteredAgentHubOrbVoice(
    tab.id,
    tab.entityId,
    target ? structuredAgentSessionHostKey(target) : ''
  )
  const orbDestination = useAgentHubOrbPanel((s) =>
    (s.shownTabId ?? s.session?.tabId) === tab.id ? s.destination : null
  )
  const chatVisible = useAgentHubOrbPanel((s) => s.chatVisible)
  const mirror = useAgentHubChatDestination(tab.id)
  const destination = orbDestination ?? mirror?.element ?? null
  const visible = orbDestination ? chatVisible : mirror ? mirror.visible : isActive
  const focused = orbDestination ? chatVisible : mirror ? mirror.focused : isFocusedGroup
  // A hub mirror or the Orb shows the chat elsewhere, so it stays connected while the tab is hidden.
  const effectsConnected = visible || preparingHandoff
  const viewTab = useMemo(
    () => ({ tabId: tab.id, worktreeId: tab.worktreeId, conversation: `${owner}:${tab.entityId}` }),
    [tab.id, tab.worktreeId, owner, tab.entityId]
  )
  const takeChatPaneFlash = useCallback(
    (pane: HTMLElement) => takePendingChatPaneFlash(tab.id, pane),
    [tab.id]
  )
  if (!target) {
    return null
  }
  return (
    <RetainedPaneHost
      worktreeId={tab.worktreeId}
      groupId={groupId}
      isVisible={isActive}
      unfocusedSplitGroup={hasSplitGroups && !isFocusedGroup}
      data-structured-agent-session-overlay-tab-id={tab.id}
      onFocusOwningGroup={onFocusOwningGroup}
      retainContent
      destination={destination}
      onShown={takeChatPaneFlash}
    >
      <PaneCard>
        <NativeChatViewTabContext value={viewTab}>
          <NativeChatPaneLifetime
            conversationKey={viewTab.conversation}
            isVisible={effectsConnected}
            shown={visible}
          >
            <NativeChatHostOutageOwner target={target}>
              <NativeChatComposerEditorOwner>
                <ActivityPortalContainer visible={visible}>
                  <Activity mode={effectsConnected ? 'visible' : 'hidden'}>
                    <AgentHubOrbComposerContext value={orbDestination ? tab.id : null}>
                      <NativeChatPresentationContext value={orbDestination ? 'orb' : 'chat'}>
                        <AgentHubOrbVoiceContext value={voice}>
                          <AgentHubOrbSessionOperationGuard
                            host={target.kind === 'environment' ? target.environmentId : 'local'}
                            sessionId={tab.entityId}
                          >
                            <Suspense fallback={null}>
                              <NativeChatView
                                mode="structured"
                                tabId={tab.id}
                                groupId={destination ? undefined : groupId}
                                sessionId={tab.entityId}
                                agent={tab.agentSessionAgent}
                                isVisible={visible}
                                isFocusedGroup={focused}
                                target={target}
                              />
                            </Suspense>
                          </AgentHubOrbSessionOperationGuard>
                        </AgentHubOrbVoiceContext>
                      </NativeChatPresentationContext>
                    </AgentHubOrbComposerContext>
                  </Activity>
                </ActivityPortalContainer>
              </NativeChatComposerEditorOwner>
            </NativeChatHostOutageOwner>
          </NativeChatPaneLifetime>
        </NativeChatViewTabContext>
      </PaneCard>
    </RetainedPaneHost>
  )
})
