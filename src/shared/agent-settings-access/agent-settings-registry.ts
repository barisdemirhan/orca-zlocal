import type {
  AgentSettingEntry,
  AgentSettingsGroupId,
  AgentSettingValueKind
} from './agent-settings-access'

const BOOL = { type: 'boolean' } as const
const choices = (values: readonly (string | number)[]): AgentSettingValueKind => ({
  type: 'enum',
  choices: values
})
const hub = (
  key: string,
  setting: string,
  group: AgentSettingsGroupId,
  value: AgentSettingValueKind,
  label: string
): AgentSettingEntry => ({
  key: `agentHub.${key}`,
  group,
  value,
  target: { kind: 'store', setting },
  label
})
const cleanupDays = { type: 'int', min: 1, max: 3650 } as const

export const AGENT_SETTINGS_REGISTRY: readonly AgentSettingEntry[] = [
  // Appearance and layout.
  hub('panelLayout', 'agentHubPanelLayout', 'look', choices(['list', 'classic']), 'Hub layout'),
  hub('listShowShells', 'agentHubListShowShells', 'look', BOOL, 'List shows plain shells'),
  hub(
    'inboxOrder',
    'agentHubInboxOrder',
    'look',
    choices(['bots-first', 'agents-first']),
    'Inbox order'
  ),
  hub('foldIdleAgents', 'agentHubFoldIdleAgents', 'look', BOOL, 'Fold idle agents'),
  hub('showBotChatsInAgents', 'agentHubShowBotChatsInAgents', 'look', BOOL, 'Bot chats in Agents'),
  hub('rememberListState', 'agentHubRememberListState', 'look', BOOL, 'Remember list state'),
  hub(
    'dockCounters',
    'agentHubDockCounters',
    'look',
    choices(['agents', 'agents-and-bots']),
    'Dock counters'
  ),
  hub('dockSize', 'agentHubDockSize', 'look', choices(['small', 'medium', 'large']), 'Dock size'),
  hub('dockAutoHide', 'agentHubDockAutoHide', 'look', BOOL, 'Hide dock when idle'),
  hub('placement', 'agentHubPlacement', 'look', choices(['dock', 'status-bar']), 'Hub placement'),
  hub(
    'defaultTab',
    'agentHubDefaultTab',
    'look',
    choices(['inbox', 'running', 'agents', 'all']),
    'Default tab'
  ),
  hub(
    'floatingLayout',
    'agentHubFloatingLayout',
    'look',
    choices(['grid', 'columns', 'rows']),
    'Floating layout'
  ),
  hub(
    'floatingDim',
    'agentHubFloatingDimMode',
    'look',
    choices(['off', 'on', 'untilClick', 'minimizeOnClick']),
    'Dim behind floating windows'
  ),
  hub('mirrorWorkStrip', 'agentHubMirrorWorkStrip', 'look', BOOL, 'Mirror work strip'),
  hub(
    'mirrorDrawerPosition',
    'agentHubMirrorDrawerPosition',
    'look',
    choices(['auto', 'side', 'bottom']),
    'Mirror drawer position'
  ),
  hub(
    'orbOpenChatsLimit',
    'agentHubOrbOpenChatsLimit',
    'look',
    choices([4, 8, 10]),
    'Orb open chats'
  ),
  hub(
    'orbNewChatAction',
    'agentHubOrbNewChatAction',
    'look',
    choices(['new-chat', 'clear-home']),
    'Orb new chat'
  ),
  hub(
    'orbKeepLiveOnSwitch',
    'agentHubOrbKeepLiveOnSwitch',
    'look',
    BOOL,
    'Keep live talk on switch'
  ),
  {
    key: 'workspaces.compactCards',
    group: 'look',
    value: BOOL,
    target: { kind: 'client', setting: 'compactWorktreeCards' },
    label: 'Compact workspace cards'
  },
  // Chat behaviour.
  {
    key: 'chat.queueFollowUps',
    group: 'chat',
    value: BOOL,
    target: { kind: 'client', setting: 'nativeChatQueueFollowUps' },
    label: 'Queue follow-ups'
  },
  {
    key: 'chat.ciResultLines',
    group: 'chat',
    value: BOOL,
    target: { kind: 'client', setting: 'nativeChatCiResultLines' },
    label: 'CI result lines'
  },
  {
    key: 'chat.resumeWorkOnRestart',
    group: 'chat',
    value: BOOL,
    target: { kind: 'client', setting: 'nativeChatResumeWorkOnRestart' },
    label: 'Resume work on restart'
  },
  // A bot's own settings.
  {
    key: 'bot.model',
    group: 'self',
    value: { type: 'string', maxLength: 512 },
    target: { kind: 'bot', field: 'model' },
    label: 'Model'
  },
  {
    key: 'bot.effort',
    group: 'self',
    value: { type: 'string', maxLength: 64 },
    target: { kind: 'bot', field: 'effort' },
    label: 'Effort'
  },
  {
    key: 'bot.fastMode',
    group: 'self',
    value: BOOL,
    target: { kind: 'bot', field: 'fastMode' },
    label: 'Fast mode'
  },
  {
    key: 'bot.name',
    group: 'self',
    value: { type: 'string', maxLength: 64 },
    target: { kind: 'bot', field: 'name' },
    label: 'Name'
  },
  {
    key: 'bot.paused',
    group: 'self',
    value: BOOL,
    target: { kind: 'bot', field: 'paused' },
    label: 'Paused'
  },
  // Notifications.
  hub('botAlertOnAsk', 'agentHubBotAlertOnAsk', 'notify', BOOL, 'Alert when a bot asks'),
  hub('botAlertOnResult', 'agentHubBotAlertOnResult', 'notify', BOOL, 'Alert on a bot result'),
  hub('botAlertOnFailure', 'agentHubBotAlertOnFailure', 'notify', BOOL, 'Alert on a bot failure'),
  hub(
    'botAlertOnSuggestion',
    'agentHubBotAlertOnSuggestion',
    'notify',
    BOOL,
    'Alert on a bot suggestion'
  ),
  hub(
    'botAutomationAlerts',
    'agentHubBotAutomationAlerts',
    'notify',
    choices(['summary', 'each-run', 'off']),
    'Bot automation alerts'
  ),
  hub('botAlertSound', 'agentHubBotAlertSound', 'notify', BOOL, 'Bot alert sound'),
  hub(
    'alertOnNeedsInput',
    'agentHubAlertOnNeedsInput',
    'notify',
    BOOL,
    'Alert when an agent waits'
  ),
  hub('alertOnFinished', 'agentHubAlertOnFinished', 'notify', BOOL, 'Alert when an agent finishes'),
  hub('alertSound', 'agentHubAlertSound', 'notify', BOOL, 'Agent alert sound'),
  ...(['enabled', 'agentTaskComplete', 'agentNeedsInput', 'terminalBell'] as const).map(
    (field): AgentSettingEntry => ({
      key: `notifications.${field}`,
      group: 'notify',
      value: BOOL,
      target: { kind: 'nested', setting: 'notifications', path: [field], via: 'client' },
      label: `Desktop notifications: ${field}`
    })
  ),
  // Workflow.
  {
    key: 'agents.default',
    group: 'flow',
    value: { type: 'tui-agent' },
    target: { kind: 'client', setting: 'defaultTuiAgent' },
    label: 'Default agent'
  },
  {
    key: 'pr.autoRefresh',
    group: 'flow',
    value: choices(['default', 'reduced', 'minimal', 'off']),
    target: { kind: 'client', setting: 'prAutoRefresh' },
    label: 'PR auto refresh'
  },
  {
    key: 'bots.enabled',
    group: 'flow',
    value: BOOL,
    target: { kind: 'client', setting: 'botsEnabled' },
    label: 'Bots enabled'
  },
  // Settings that delete or archive workspaces.
  ...(
    [
      'merged',
      'botWorkspaces',
      'automationRuns',
      'orchestrationWorkers',
      'unchanged',
      'inactive'
    ] as const
  ).map((rule): AgentSettingEntry => ({
    key: `cleanup.${rule}`,
    group: 'cleanup',
    value: BOOL,
    target: {
      kind: 'nested',
      setting: 'workspaceCleanupPolicy',
      path: [rule, 'enabled'],
      via: 'client'
    },
    label: `Clean up: ${rule}`
  })),
  {
    key: 'cleanup.unchangedAfterDays',
    group: 'cleanup',
    value: cleanupDays,
    target: {
      kind: 'nested',
      setting: 'workspaceCleanupPolicy',
      path: ['unchanged', 'afterDays'],
      via: 'client'
    },
    label: 'Unchanged after days'
  },
  {
    key: 'cleanup.inactiveAfterDays',
    group: 'cleanup',
    value: cleanupDays,
    target: {
      kind: 'nested',
      setting: 'workspaceCleanupPolicy',
      path: ['inactive', 'afterDays'],
      via: 'client'
    },
    label: 'Inactive after days'
  },
  {
    key: 'cleanup.inactiveAction',
    group: 'cleanup',
    value: choices(['delete', 'archive']),
    target: {
      kind: 'nested',
      setting: 'workspaceCleanupPolicy',
      path: ['inactive', 'action'],
      via: 'client'
    },
    label: 'Inactive workspaces are'
  },
  {
    key: 'cleanup.keepWhen',
    group: 'cleanup',
    value: choices(['uncommitted', 'any-local-files']),
    target: {
      kind: 'nested',
      setting: 'workspaceCleanupPolicy',
      path: ['keepWhen'],
      via: 'client'
    },
    label: 'Keep workspaces with'
  }
]
