import { translate } from '@/i18n/i18n'
import { Button } from '../ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select'
import { toast } from 'sonner'
import { SettingsRow } from '../settings/form-controls/SettingsFormControls'
import { useListedBots } from '@/lib/use-listed-bots'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import { AgentHubMirrorBotFace } from './AgentHubMirrorBotFace'
import { openBotPage } from './agent-hub-bot-page-open'
import { useAgentHubOrbBot } from './use-agent-hub-orb-bot'

/** Which of this computer's bots is the Orb, and the way to that bot's own page. */
export function AgentHubSettingsOrbBotRow(): React.JSX.Element {
  const orbBot = useAgentHubOrbBot()
  const local = useListedBots().filter((bot) => bot.hostId === LOCAL_EXECUTION_HOST_ID)
  const label = translate('agentHub.orb.bot.choose', 'Orb bot')
  const choose = (botId: string): void => {
    if (botId === orbBot?.id) {
      return
    }
    window.api.agentHub.orb.setBot({ botId }).catch(() => {
      toast.error(translate('agentHub.orb.bot.chooseFailed', 'Could not change the Orb bot.'))
    })
  }
  return (
    <SettingsRow
      label={label}
      control={
        <div className="flex items-center gap-2">
          <Select value={orbBot?.id ?? ''} onValueChange={choose}>
            <SelectTrigger aria-label={label}>
              <SelectValue>{orbBot?.name}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {local.map((bot) => (
                <SelectItem key={bot.id} value={bot.id}>
                  <span className="flex items-center gap-2">
                    <AgentHubMirrorBotFace bot={bot} size={16} />
                    {bot.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={!orbBot}
            onClick={() => orbBot && void openBotPage(orbBot)}
          >
            {translate('agentHub.orb.bot.openPage', 'Open bot page')}
          </Button>
        </div>
      }
    />
  )
}
