import { worktreeIdsEqual } from '../../../../shared/worktree/id'
import type { RuntimeMobileSessionTabsSnapshot } from '../../../../shared/remote-runtime/session-graph/runtime-session-contracts'
import type { RuntimeStore } from '../../construction/runtime-store-contract'

type SavedSession = ReturnType<NonNullable<RuntimeStore['getWorkspaceSession']>> | undefined

/** Every tab a removed worktree held, saved or live, whose spawn lineage goes with it. */
export function removedWorktreeTabIds(
  worktreeId: string,
  sessions: readonly SavedSession[],
  snapshot: RuntimeMobileSessionTabsSnapshot | undefined
): Set<string> {
  const saved = sessions.flatMap((session) =>
    [session?.tabsByWorktree, session?.unifiedTabs].flatMap((tabs) =>
      Object.values(tabs ?? {})
        .flat()
        .filter((tab) => worktreeIdsEqual(tab.worktreeId, worktreeId))
        .map((tab) => tab.id)
    )
  )
  const live = (snapshot?.tabs ?? []).map((tab) =>
    tab.type === 'terminal' ? tab.parentTabId : tab.id
  )
  return new Set([...saved, ...live])
}
