import { waitForPromiseWithSignal } from '../../../../../../shared/concurrency/abort-signal-reason'
import { findPathFromTerminalCwd } from '../../host-files/terminal-host-workspace-file'
import {
  getTerminalFileContext,
  matchPanePathForm
} from '../../host-files/terminal-file-path-mapping'
import type { LiveCwdLink } from './terminal-file-open-deps'

// Why short: browsers drop the right to write the clipboard a few seconds after the click.
const LIVE_CWD_LOOKUP_MS = 2_000

/** Copy must name the file Open opens, so it asks for the terminal's live cwd as Open does. */
export async function lookUpLiveCwdPath(deps: LiveCwdLink, paneCwdPath: string): Promise<string> {
  const context = getTerminalFileContext(
    deps.worktreeId,
    deps.worktreePath,
    deps.runtimeEnvironmentId
  )
  try {
    // Why a deadline here: the call's own timeout skips time spent queued or joining a slow host check.
    const liveCwdPath = await waitForPromiseWithSignal(
      findPathFromTerminalCwd(context, deps.relativeLinkPath, {
        terminalHandle: deps.terminalHandle,
        cwd: deps.relativeLinkCwd,
        timeoutMs: LIVE_CWD_LOOKUP_MS
      }),
      AbortSignal.timeout(LIVE_CWD_LOOKUP_MS)
    )
    return liveCwdPath ? matchPanePathForm(liveCwdPath, paneCwdPath) : paneCwdPath
  } catch {
    // Why: an unreachable, slow or older host can't name it; the pane's cwd is still the best guess.
    return paneCwdPath
  }
}
