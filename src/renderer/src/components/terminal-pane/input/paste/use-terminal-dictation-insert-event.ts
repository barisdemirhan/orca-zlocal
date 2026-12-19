import { useEffect } from 'react'
import { registerDictationTerminalTarget } from '@/components/dictation/dictation-insertion-target'
import type { PaneManager } from '@/lib/pane-manager/pane-manager'
import {
  resolvePasteIngestHostPlatform,
  waitForAgentPasteEnterDelay
} from '@/lib/agent-session/messaging/paste/agent-paste-enter-delay'
import type { PtyTransport } from '../../pty-transport/pty-transport-types'
import {
  acquireTerminalInputMountLease,
  hasTerminalMountRetentionLease
} from '../../terminal-mount-retention-leases'
import { remotePtyOwnerMachineForPtyId } from '../../pty-transport/host-ownership/pty-owner-machine-platform'
import { handleTerminalProgrammaticTextPaste } from './terminal-programmatic-text-paste'

export function useTerminalDictationInsertEvent({
  isActiveRef,
  managerRef,
  paneTransportsRef,
  tabId,
  worktreeId,
  worktreeIdRef
}: {
  isActiveRef: React.RefObject<boolean>
  managerRef: React.RefObject<PaneManager | null>
  paneTransportsRef: React.RefObject<Map<number, PtyTransport>>
  tabId: string
  worktreeId?: string
  worktreeIdRef: React.RefObject<string>
}): void {
  // Dictation finishes into the pane it started in, even if this tab was switched away meanwhile.
  useEffect(
    () =>
      registerDictationTerminalTarget(tabId, {
        insert: async (text, paneId) => {
          // A retained (hidden) tab keeps its terminal mounted until the insertion lands.
          const releaseLease = hasTerminalMountRetentionLease(worktreeIdRef.current, tabId)
            ? acquireTerminalInputMountLease({ worktreeId: worktreeIdRef.current, tabId })
            : undefined
          try {
            return await handleTerminalProgrammaticTextPaste({
              detail: { tabId, text, paneId },
              tabId,
              worktreeId,
              getManager: () => managerRef.current,
              getPaneTransports: () => paneTransportsRef.current,
              // A hidden tab's terminal must not take focus from where the user went.
              focusAfterPaste: () => isActiveRef.current
            })
          } finally {
            releaseLease?.()
          }
        },
        pressEnter: async (paneId, stillQueued, pasteBytes) => {
          const transport = paneTransportsRef.current.get(paneId)
          const ptyId = transport?.getPtyId()
          // Like an agent prompt paste: wait for host ingest of the bracketed paste before Enter (#16680).
          await waitForAgentPasteEnterDelay(
            transport?.getRemotePlatform?.() ??
              resolvePasteIngestHostPlatform(ptyId ? remotePtyOwnerMachineForPtyId(ptyId) : null),
            pasteBytes
          )
          if (!stillQueued()) {
            return
          }
          // Pane restart swaps the transport/PTY during the wait; don't Enter a replacement session.
          const currentTransport = paneTransportsRef.current.get(paneId)
          if (currentTransport !== transport || currentTransport?.getPtyId() !== ptyId) {
            return
          }
          managerRef.current
            ?.getPanes()
            .find((pane) => pane.id === paneId)
            ?.terminal.input('\r')
        }
      }),
    [isActiveRef, managerRef, paneTransportsRef, tabId, worktreeId, worktreeIdRef]
  )
}
