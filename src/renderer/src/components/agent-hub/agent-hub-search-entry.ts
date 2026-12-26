import type { SettingsSearchEntry } from '../settings/search/settings-search'
import { translate } from '@/i18n/i18n'
import { searchKeywords } from '../settings/search/settings-search-keywords'

export function getAgentHubSearchEntry(): SettingsSearchEntry {
  return {
    title: translate('auto.components.settings.experimental.search.agentHub.title', 'Agent Hub'),
    description: translate(
      'auto.components.settings.experimental.search.agentHub.description',
      'One place for every agent and terminal: answer questions, approve commands, and jump to any pane.'
    ),
    keywords: searchKeywords([
      ['auto.components.settings.experimental.search.0d24759f14', 'experimental'],
      ['auto.components.settings.experimental.search.agentHub.agents', 'agents'],
      ['auto.components.settings.experimental.search.agentHub.inbox', 'inbox'],
      ['auto.components.settings.experimental.search.agentHub.statusBar', 'status bar'],
      ['auto.components.settings.experimental.search.agentHub.terminals', 'terminals'],
      ['auto.components.settings.experimental.search.agentHub.alerts', 'alerts'],
      ['auto.components.settings.experimental.search.agentHub.sound', 'sound'],
      ['auto.components.settings.experimental.search.agentHub.notifications', 'notifications'],
      ['auto.components.settings.experimental.search.agentHub.dock', 'dock'],
      ['auto.components.settings.experimental.search.agentHub.notch', 'notch'],
      ['auto.components.settings.experimental.search.agentHub.mute', 'mute'],
      ['auto.components.settings.experimental.search.agentHub.questions', 'questions'],
      ['auto.agentHub.search.mirror', 'mirror'],
      ['auto.agentHub.search.canvas', 'canvas'],
      ['auto.agentHub.search.dim', 'dim'],
      ['auto.agentHub.search.quickreply', 'quick reply'],
      ['auto.agentHub.search.outline', 'outline'],
      ['auto.agentHub.search.tray', 'tray'],
      ['auto.agentHub.search.popout', 'pop out'],
      ['auto.agentHub.search.microphone', 'microphone'],
      ['auto.agentHub.search.shortcut', 'shortcut'],
      ['auto.agentHub.search.restore', 'restore'],
      ['auto.agentHub.search.shells', 'shells'],
      ['auto.agentHub.search.orb', 'orb'],
      ['auto.agentHub.search.voice', 'voice'],
      ['agentHub.settings.search.bots', 'bots'],
      ['agentHub.settings.search.botNotifications', 'bot notifications'],
      ['agentHub.settings.search.inboxOrder', 'inbox order'],
      ['agentHub.settings.search.counters', 'counters'],
      ['agentHub.settings.search.workStrip', 'work strip'],
      ['agentHub.settings.search.drawer', 'drawer'],
      ['agentHub.settings.search.openChats', 'open chats'],
      ['agentHub.settings.search.automation', 'automation']
    ])
  }
}
