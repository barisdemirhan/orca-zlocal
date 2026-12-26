import { useEffect, useLayoutEffect, useRef } from 'react'
import type { ITheme, Terminal } from '@xterm/xterm'
import type { DashboardCardTerminalInput } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { buildPreviewLiveAppearanceOptions } from '../../standalone-terminal/rendering/preview-terminal-options'
import { syncPreviewTerminalLigatures } from '../../standalone-terminal/rendering/preview-terminal-ligatures'

type PreviewPresentation = { visible: boolean }

export function usePreviewPresentation(visible: boolean) {
  const presentationRef = useRef<PreviewPresentation>({ visible })
  const activateRef = useRef<(() => void) | null>(null)
  useLayoutEffect(() => {
    presentationRef.current = { visible }
    if (visible) {
      activateRef.current?.()
    }
  }, [visible])
  return { presentationRef, activateRef }
}

export function createPreviewActivation(
  boxFit: { schedule: () => void },
  gridClaim: { schedule: () => void }
): () => void {
  return () => {
    boxFit.schedule()
    gridClaim.schedule()
  }
}

export type AgentTerminalPreviewProps = {
  ptyId: string
  terminalInput?: DashboardCardTerminalInput | null
  visible?: boolean
  className?: string
  onRequestClose?: () => void
}

export function observePreviewBox(
  container: HTMLElement,
  boxFit: { schedule: () => void },
  gridClaim: { schedule: () => void }
): ResizeObserver | null {
  const observer =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
          boxFit.schedule()
          gridClaim.schedule()
        })
  if (container.parentElement) {
    observer?.observe(container.parentElement)
  }
  observer?.observe(container)
  return observer
}

export function usePreviewAppearance(
  terminalRef: React.RefObject<Terminal | null>,
  settings: GlobalSettings | null,
  macOptionIsMeta: boolean,
  fontLoadKey: string | undefined,
  appearance: {
    theme: ITheme | null
    mode: 'light' | 'dark'
    forcedColors: boolean
    // Why: font and ligature changes apply live, so the grid must be re-fit after them.
    refits: [
      React.RefObject<{ schedule: () => void } | null>,
      React.RefObject<{ schedule: () => void } | null>
    ]
  }
): void {
  const { theme, mode, forcedColors, refits } = appearance
  const [boxFitRef, gridClaimRef] = refits
  useEffect(() => {
    const terminal = terminalRef.current
    if (!terminal) {
      return
    }
    Object.assign(
      terminal.options,
      buildPreviewLiveAppearanceOptions(settings, macOptionIsMeta, theme, { mode, forcedColors })
    )
    syncPreviewTerminalLigatures(terminal, settings)
    boxFitRef.current?.schedule()
    gridClaimRef.current?.schedule()
  }, [
    terminalRef,
    boxFitRef,
    gridClaimRef,
    settings,
    macOptionIsMeta,
    fontLoadKey,
    theme,
    mode,
    forcedColors
  ])
}
