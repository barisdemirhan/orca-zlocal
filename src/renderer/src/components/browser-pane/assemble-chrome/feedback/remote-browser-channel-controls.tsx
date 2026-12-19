import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { Button } from '@/components/ui/button'
import { SettingsSegmentedControl } from '@/components/settings/form-controls/SettingsFormControls'
import {
  getBrowserClientHostedRemoteOptions,
  type BrowserClientHostedRemoteChoice
} from '@/components/settings/browser/routing/browser-client-hosted-remote-copy'
import { appStoreActions } from '@/store/actions'
import { moveBrowserPageAcrossDevices } from '../../navigate/device-move/browser-page-device-move'
import { browserPageMoveOutcomeText } from '../../navigate/device-move/browser-page-device-move-copy'

/** Where new pages render, and a way to move this page when it sits on the other side. */
export function RemoteBrowserChannelControls({
  runtimeEnvironmentId,
  hostLabel,
  pageChannel,
  page,
  onMoved
}: {
  runtimeEnvironmentId: string
  hostLabel: string
  pageChannel: BrowserClientHostedRemoteChoice
  page: { id: string; worktreeId: string; url: string | null } | undefined
  onMoved: () => void
}): React.JSX.Element {
  const choice: BrowserClientHostedRemoteChoice = useAppStoreKey('settings', (settings) =>
    settings?.browserClientHostedRemoteEnabled === false ? 'server' : 'device'
  )
  const updateSettings = appStoreActions.updateSettings
  const t = useTranslate()
  const [moving, setMoving] = useState(false)
  const label = t('browser.remoteEgress.channelLabel', 'Open new pages on')
  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <SettingsSegmentedControl
        size="sm"
        equalWidth
        ariaLabel={label}
        value={choice}
        onChange={(value) => {
          void updateSettings({ browserClientHostedRemoteEnabled: value === 'device' })
        }}
        options={getBrowserClientHostedRemoteOptions()}
      />
      {page && pageChannel !== choice ? (
        <Button
          type="button"
          size="xs"
          variant="secondary"
          className="self-start"
          disabled={moving}
          data-testid="remote-egress-move-page"
          title={t(
            'browser.remoteEgress.moveCaveat',
            'Opens a new page at this page’s last address and closes this one. Signed-in and other transient page state may differ.'
          )}
          onClick={() => {
            setMoving(true)
            const destination = choice === 'server' ? 'server' : 'client'
            void moveBrowserPageAcrossDevices({
              browserPageId: page.id,
              worktreeId: page.worktreeId,
              environmentId: runtimeEnvironmentId,
              destination,
              url: page.url
            })
              .then((outcome) => {
                const text = browserPageMoveOutcomeText(outcome, destination)
                if (text) {
                  toast.error(text)
                }
                if (outcome !== 'failed') {
                  onMoved()
                }
              })
              .catch((error: unknown) => {
                toast.error(error instanceof Error ? error.message : String(error))
              })
              .finally(() => setMoving(false))
          }}
        >
          {choice === 'device'
            ? t('browser.remoteEgress.moveHere', 'Reopen this page here')
            : t('browser.remoteEgress.moveToHost', 'Reopen this page on {{value0}}', {
                value0: hostLabel
              })}
        </Button>
      ) : null}
    </div>
  )
}
