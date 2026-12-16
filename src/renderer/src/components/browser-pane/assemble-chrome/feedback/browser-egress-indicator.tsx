import { useState } from 'react'
import { Globe, Monitor, Server } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import { toast } from 'sonner'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { Button } from '@/components/ui/button'
import { SettingsSegmentedControl } from '@/components/settings/form-controls/SettingsFormControls'
import {
  getBrowserClientHostedRemoteOptions,
  type BrowserClientHostedRemoteChoice
} from '@/components/settings/browser/routing/browser-client-hosted-remote-copy'
import { moveBrowserPageAcrossDevices } from '../../navigate/device-move/browser-page-device-move'
import { browserPageMoveOutcomeText } from '../../navigate/device-move/browser-page-device-move-copy'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  BROWSER_CLIENT_HOSTED_REMOTE_SETTINGS_TARGET_ID,
  BROWSER_SSH_WORKSPACE_ROUTING_SETTINGS_TARGET_ID
} from '@/components/settings/navigation/settings-navigation-types'
import {
  parseExecutionHostId,
  toRuntimeExecutionHostId,
  toSshExecutionHostId
} from '../../../../../../shared/execution-host/execution-host'
import { getHostSettingOverride } from '../../../../../../shared/execution-host/host-setting-overrides'
import { getExecutionHostIdForWorktree } from '@/lib/workspace/ownership/worktree-runtime-owner'
import { resolveSshWorkspaceBrowserRouteEligibility } from '@/lib/browser/workspace/ssh-workspace-browser-route-eligibility'
import type { GlobalSettings } from '../../../../../../shared/settings/global-settings-types'
import {
  useClientHostViewer,
  type ClientHostViewerAnswer
} from '@/runtime/browser/client-hosting/use-client-host-viewer'
import type { Translate } from '@/i18n/use-translate'
import { appStoreActions } from '@/store/actions'

function runtimeHostLabel(
  settings: Pick<GlobalSettings, 'hostSettingOverrides'>,
  environmentId: string,
  environmentName: string | undefined
): string {
  return (
    getHostSettingOverride(settings, toRuntimeExecutionHostId(environmentId), 'displayLabel') ??
    environmentName ??
    environmentId
  )
}

/** Use the shared globe slot to expose egress location because local and remotely routed pages otherwise look identical. */
function EgressIndicatorButton({
  icon,
  egress,
  description,
  detail,
  settingsSectionId,
  renderControls
}: {
  icon: React.ReactNode
  egress: 'ssh' | 'local' | 'remote'
  description: string
  detail: string
  settingsSectionId: string
  renderControls?: (close: () => void) => React.ReactNode
}): React.JSX.Element {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  const openSettingsTarget = appStoreActions.openSettingsTarget
  const openSettingsPage = appStoreActions.openSettingsPage
  return (
    <Popover modal={false} open={open} onOpenChange={setOpen}>
      {/* Why: suppress the hover tooltip while the popover is open — both anchor below the icon and would overlap. */}
      <Tooltip open={open ? false : undefined}>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
              aria-label={description}
              data-testid="ssh-egress-indicator"
              data-egress={egress}
              // Why: the address bar form focuses its input on any click inside it.
              onClick={(event) => event.stopPropagation()}
            >
              {icon}
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={8}>
          {description}
        </TooltipContent>
      </Tooltip>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={8}
        className="w-72 p-3"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="text-sm font-medium text-foreground">{description}</div>
        <div className="mt-1 text-xs leading-5 text-muted-foreground">{detail}</div>
        {renderControls?.(() => setOpen(false))}
        <Button
          type="button"
          variant="link"
          size="xs"
          className="mt-1.5 h-auto px-0"
          data-testid="ssh-egress-indicator-settings"
          onClick={() => {
            setOpen(false)
            openSettingsTarget({
              pane: 'browser',
              repoId: null,
              sectionId: settingsSectionId
            })
            openSettingsPage()
          }}
        >
          {t('browser.sshEgress.settingsLink', 'Routing settings')}
        </Button>
      </PopoverContent>
    </Popover>
  )
}

/** Egress for desktop browser pages in local and remote workspaces. */
export function SshEgressIndicator({
  worktreeId
}: {
  worktreeId: string
}): React.JSX.Element | null {
  const t = useTranslate()
  const executionHostId = useAppStore((s) => getExecutionHostIdForWorktree(s, worktreeId))
  const sshTargetLabels = useAppStoreKey('sshTargetLabels')
  const hostSettingOverrides = useAppStoreKey(
    'settings',
    (settings) => settings?.hostSettingOverrides
  )
  const browserSshWorkspaceRoutingEnabled = useAppStoreKey(
    'settings',
    (settings) => settings?.browserSshWorkspaceRoutingEnabled
  )
  const browserSshWorkspaceRoutingDisabledTargetIds = useAppStoreKey(
    'settings',
    (settings) => settings?.browserSshWorkspaceRoutingDisabledTargetIds
  )
  const runtimeEnvironments = useAppStoreKey('runtimeEnvironments')
  const host = parseExecutionHostId(executionHostId)
  const environment =
    host?.kind === 'runtime'
      ? runtimeEnvironments.find((candidate) => candidate.id === host.environmentId)
      : undefined
  const routeEligibility = resolveSshWorkspaceBrowserRouteEligibility(
    executionHostId,
    { browserSshWorkspaceRoutingEnabled, browserSshWorkspaceRoutingDisabledTargetIds },
    runtimeEnvironments
  )
  const targetId = routeEligibility?.targetId
  const routed = routeEligibility?.eligible ?? false
  const hostLabel =
    host?.kind === 'runtime'
      ? runtimeHostLabel({ hostSettingOverrides }, host.environmentId, environment?.name)
      : targetId
        ? (getHostSettingOverride(
            { hostSettingOverrides },
            toSshExecutionHostId(targetId),
            'displayLabel'
          ) ??
          sshTargetLabels.get(targetId) ??
          targetId)
        : null
  if (hostLabel === null) {
    return <Globe className="size-3.5 shrink-0 text-muted-foreground" />
  }
  return (
    <EgressIndicatorButton
      icon={routed ? <Server className="size-3.5" /> : <Monitor className="size-3.5" />}
      egress={routed ? 'ssh' : 'local'}
      description={
        routed
          ? t('browser.sshEgress.routedTooltip', 'Browsing through {{value0}}', {
              value0: hostLabel
            })
          : t('browser.sshEgress.localTooltip', 'Browsing from this device, not {{value0}}', {
              value0: hostLabel
            })
      }
      detail={
        routed
          ? t(
              'browser.sshEgress.routedDetail',
              "Network traffic and DNS go through the workspace's SSH host."
            )
          : t('browser.sshEgress.localDetail', 'Pages load from this machine and its network.')
      }
      settingsSectionId={
        routeEligibility
          ? BROWSER_SSH_WORKSPACE_ROUTING_SETTINGS_TARGET_ID
          : BROWSER_CLIENT_HOSTED_REMOTE_SETTINGS_TARGET_ID
      }
    />
  )
}

/** A teammate's page sends only loopback through the shared host (browserRouteProxyBypassRules); null while unknown. */
export function remoteRuntimeEgressCopy(
  t: Translate,
  args: {
    presentation: 'client-hosted' | 'streamed'
    viewer: ClientHostViewerAnswer
    hostLabel: string
  }
): { description: string; detail: string } | null {
  const value = { value0: args.hostLabel }
  if (args.presentation === 'streamed') {
    return {
      description: t('browser.remoteEgress.streamedTooltip', 'Browsing on {{value0}}', value),
      detail: t(
        'browser.remoteEgress.streamedDetail',
        'The page runs on the remote host and streams to this device.'
      )
    }
  }
  if (args.viewer === 'unknown') {
    return null
  }
  if (args.viewer === 'teammate') {
    return {
      description: t(
        'browser.remoteEgress.teammateTooltip',
        'Browsing localhost through {{value0}}',
        value
      ),
      detail: t(
        'browser.remoteEgress.teammateDetail',
        'The page renders on this device. Localhost pages go through the shared host; other sites load from your network.'
      )
    }
  }
  return {
    description: t(
      'browser.remoteEgress.clientHostedTooltip',
      'Browsing through {{value0}}',
      value
    ),
    detail: t(
      'browser.remoteEgress.clientHostedDetail',
      'The page renders on this device. Network traffic and DNS go through the remote host.'
    )
  }
}

/** Remote-runtime browser pages: client-hosted (renders here) or streamed from the host. */
export function RemoteRuntimeEgressIndicator({
  runtimeEnvironmentId,
  presentation,
  page
}: {
  runtimeEnvironmentId: string
  presentation: 'client-hosted' | 'streamed'
  /** The page this address bar belongs to, so the popover can move it to the other channel. */
  page?: { id: string; worktreeId: string; url: string | null }
}): React.JSX.Element {
  const t = useTranslate()
  const hostSettingOverrides = useAppStoreKey(
    'settings',
    (settings) => settings?.hostSettingOverrides
  )
  const environmentName = useAppStoreKey(
    'runtimeEnvironments',
    (runtimeEnvironments) =>
      runtimeEnvironments.find((environment) => environment.id === runtimeEnvironmentId)?.name
  )
  const hostLabel = runtimeHostLabel(
    { hostSettingOverrides },
    runtimeEnvironmentId,
    environmentName
  )
  const clientHosted = presentation === 'client-hosted'
  const viewer = useClientHostViewer(runtimeEnvironmentId, clientHosted)
  const copy = remoteRuntimeEgressCopy(t, { presentation, viewer, hostLabel })
  if (!copy) {
    // Where traffic goes depends on whose host this is; claim nothing until that is known.
    return <Server className="size-3.5 shrink-0 text-muted-foreground" />
  }
  return (
    <EgressIndicatorButton
      icon={<Server className="size-3.5" />}
      egress="remote"
      description={copy.description}
      detail={copy.detail}
      settingsSectionId={BROWSER_CLIENT_HOSTED_REMOTE_SETTINGS_TARGET_ID}
      renderControls={(close) => (
        <RemoteBrowserChannelControls
          runtimeEnvironmentId={runtimeEnvironmentId}
          hostLabel={hostLabel}
          pageChannel={clientHosted ? 'device' : 'server'}
          page={page}
          onMoved={close}
        />
      )}
    />
  )
}

/** Where new pages render, and a way to move this page when it sits on the other side. */
function RemoteBrowserChannelControls({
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
