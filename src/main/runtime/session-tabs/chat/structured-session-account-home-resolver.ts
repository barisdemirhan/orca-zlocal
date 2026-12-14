import type { AgentSessionAccountHome } from '../../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'

export type StructuredAgentAccountHomeResolver =
  | ((
      context: {
        launchEnv: NodeJS.ProcessEnv
        location: {
          executionHostId: string
          wslDistro: string | null
          workspaceId: string
          workspaceKind: 'folder' | 'git-worktree'
        }
      },
      permissionMode?: string
    ) => AgentSessionAccountHome | Promise<AgentSessionAccountHome>)
  | null
