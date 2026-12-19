import type { Translate } from '@/i18n/use-translate'
import type {
  AgentSettingsAccessLevel,
  AgentSettingsGroupId
} from '../../../../../shared/agent-settings-access/agent-settings-access'

export function levelOptions(t: Translate): { value: AgentSettingsAccessLevel; label: string }[] {
  return [
    { value: 'free', label: t('agentAccess.level.free', 'Free') },
    { value: 'ask', label: t('agentAccess.level.ask', 'Ask me') },
    { value: 'off', label: t('agentAccess.level.off', 'Off') }
  ]
}

export function groupCopy(
  t: Translate
): Record<AgentSettingsGroupId, { name: string; description: string }> {
  return {
    look: {
      name: t('agentAccess.group.look.name', 'Appearance and layout'),
      description: t('agentAccess.group.look.description', 'Only changes how Orca looks.')
    },
    chat: {
      name: t('agentAccess.group.chat.name', 'Chat behaviour'),
      description: t('agentAccess.group.chat.description', 'Affects you, grants no access.')
    },
    self: {
      name: t('agentAccess.group.self.name', 'Bot settings'),
      description: t(
        'agentAccess.group.self.description',
        'A bot’s model, effort, name and pause state.'
      )
    },
    notify: {
      name: t('agentAccess.group.notify.name', 'Notifications'),
      description: t(
        'agentAccess.group.notify.description',
        'Turning these off can hide questions from you.'
      )
    },
    flow: {
      name: t('agentAccess.group.flow.name', 'Workflow'),
      description: t('agentAccess.group.flow.description', 'Changes what runs in the background.')
    },
    cleanup: {
      name: t('agentAccess.group.cleanup.name', 'Settings that delete'),
      description: t(
        'agentAccess.group.cleanup.description',
        'Workspace cleanup can delete worktrees.'
      )
    }
  }
}

/** Translated names for the always-locked chips, keyed like AGENT_SETTINGS_LOCKED. */
export function lockedLabels(t: Translate): Record<string, string> {
  return {
    'chat.permissionMode': t('agentAccess.locked.items.chatPermissionMode', 'Chat permission mode'),
    'agents.defaultArgs': t('agentAccess.locked.items.agentDefaultArgs', 'Agent default arguments'),
    'agents.defaultEnv': t('agentAccess.locked.items.agentDefaultEnv', 'Agent default environment'),
    'bot.permissionMode': t('agentAccess.locked.items.botPermissionMode', 'Bot permission mode'),
    'bot.members': t('agentAccess.locked.items.botMembers', 'Who can ask a bot'),
    'bot.shares': t('agentAccess.locked.items.botShares', 'Team shares'),
    'bot.secrets': t('agentAccess.locked.items.botSecrets', 'Project secrets'),
    'bot.connectors': t(
      'agentAccess.locked.items.botConnectors',
      'Slack, Linear, GitHub and Discord links'
    ),
    'bot.repos': t('agentAccess.locked.items.botRepos', 'Bot repositories and skill projects'),
    accounts: t('agentAccess.locked.items.accounts', 'Accounts and account switching'),
    pairing: t('agentAccess.locked.items.pairing', 'Pairing and servers'),
    agentAccess: t('agentAccess.locked.items.accessPanel', 'This access panel')
  }
}
