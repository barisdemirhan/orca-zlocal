import type { SettingsSearchEntry } from '../search/settings-search'
import { translate } from '@/i18n/i18n'
import { searchKeywords } from '../search/settings-search-keywords'

export function getAgentAccessSearchEntry(): SettingsSearchEntry {
  return {
    title: translate('agentAccess.search.title', 'Agent access'),
    description: translate(
      'agentAccess.search.description',
      'Choose which settings agents and bots may change: free, ask me or off.'
    ),
    keywords: searchKeywords([
      ['agentAccess.search.keyword.agents', 'agents'],
      ['agentAccess.search.keyword.bots', 'bots'],
      ['agentAccess.search.keyword.permissions', 'permissions'],
      ['agentAccess.search.keyword.cli', 'cli']
    ])
  }
}
