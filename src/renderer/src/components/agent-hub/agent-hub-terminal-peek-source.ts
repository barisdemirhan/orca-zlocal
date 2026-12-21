import type { AgentHubPeekLinkSource } from './agent-hub-peek-routing'

/** A terminal file link's Peek source; `open(true)` opens it with the system default app. */
export function terminalFilePeekSource(
  deps: { worktreeId: string; worktreePath: string; runtimeEnvironmentId?: string | null },
  line: number | null | undefined,
  column: number | null | undefined,
  event: AgentHubPeekLinkSource['event'],
  open: (external: boolean) => void
): AgentHubPeekLinkSource {
  const runtimeEnvironmentId = deps.runtimeEnvironmentId
  return {
    worktreeId: deps.worktreeId,
    onPairedRuntime: Boolean(runtimeEnvironmentId),
    ...(runtimeEnvironmentId ? { sourceOwner: { kind: 'runtime', runtimeEnvironmentId } } : {}),
    worktreePath: deps.worktreePath,
    line,
    column,
    event,
    openInWorkspace: () => open(false),
    openExternally: () => open(true)
  }
}
