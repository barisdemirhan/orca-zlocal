import { useEffect } from 'react'
import { useAppStore } from '@/store'
import { addAppKeyListener, removeAppKeyListener } from '@/lib/keyboard/app-keyboard-router'
import { getShortcutPlatform } from '@/lib/keyboard/shortcut-platform'
import { keybindingMatchesAction } from '../../../../shared/keybindings/matching'
import type { KeybindingActionId } from '../../../../shared/keybindings/types'
import { setAgentHubPeekTabCloser } from './agent-hub-peek-close-shortcut'
import {
  closeAgentHubPeekTabFromShortcut,
  cycleAgentHubPeekTab,
  isAgentHubPeekFocused,
  openBlankAgentHubPeekTab
} from './agent-hub-peek-tab-actions'

const TAB_KEYS: readonly { actions: readonly KeybindingActionId[]; run: () => boolean }[] = [
  {
    actions: ['tab.newTerminal', 'tab.newBrowser'],
    run: () => {
      openBlankAgentHubPeekTab()
      return true
    }
  },
  { actions: ['tab.close'], run: () => closeAgentHubPeekTabFromShortcut() },
  { actions: ['tab.nextSameType', 'tab.nextAllTypes'], run: () => cycleAgentHubPeekTab(1) },
  {
    actions: ['tab.previousSameType', 'tab.previousAllTypes'],
    run: () => cycleAgentHubPeekTab(-1)
  }
]

/** Tab chords pressed inside Peek act on its tabs, not on the workspace behind the shade. */
export function useAgentHubPeekTabKeys(open: boolean): void {
  useEffect(() => {
    if (!open) {
      return undefined
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      // A key main took from a page comes back without a target; focus says whose it was.
      if (event.defaultPrevented || !isAgentHubPeekFocused(event.target ?? undefined)) {
        return
      }
      const { keybindings } = useAppStore.getState()
      const platform = getShortcutPlatform()
      const key = TAB_KEYS.find((entry) =>
        entry.actions.some((action) =>
          keybindingMatchesAction(action, event, platform, keybindings)
        )
      )
      if (!key || (!event.repeat && !key.run())) {
        return
      }
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    addAppKeyListener('keydown', onKeyDown, { first: true })
    setAgentHubPeekTabCloser(closeAgentHubPeekTabFromShortcut)
    return () => {
      removeAppKeyListener('keydown', onKeyDown)
      setAgentHubPeekTabCloser(null)
    }
  }, [open])
}
