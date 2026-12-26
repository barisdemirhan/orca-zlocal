import { cn } from '@/lib/class-names'
import { Loader2, Moon, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { translate } from '@/i18n/i18n'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import type { PaneSleepReason } from '@/lib/agent-session/resume/pane-spawn-deferral-registry'

function sleepingReasonDetail(reason: PaneSleepReason, t: Translate = translate): string | null {
  switch (reason) {
    case 'workspace_slept':
      return null
    case 'paused':
      return t(
        'auto.components.terminal.pane.TerminalSleepingPaneOverlay.pausedDetail',
        'Automatic restores are paused because the host stopped unexpectedly. Your session is saved.'
      )
    case 'live_cap':
      return t(
        'auto.components.terminal.pane.TerminalSleepingPaneOverlay.liveCapDetail',
        'Enough agents are already running on this host. Your session is saved.'
      )
    case 'pressure':
      return t(
        'auto.components.terminal.pane.TerminalSleepingPaneOverlay.pressureDetail',
        'The host is under heavy load. Your session is saved.'
      )
    case 'deadline':
      return t(
        'auto.components.terminal.pane.TerminalSleepingPaneOverlay.deadlineDetail',
        'The host was busy restoring other terminals. Your session is saved.'
      )
  }
}

/** A restore the host kept asleep. Clicking anywhere on the pane resumes it. */
export function TerminalSleepingPaneOverlay({
  reason,
  onResume,
  onResumeAutomaticRestores,
  presentation
}: {
  reason: PaneSleepReason
  presentation?: {
    title: string
    detail: string
    action: string
    pending: boolean
    disabled: boolean
    error?: string
  }
  onResume: () => void
  /** Present only when the host can clear its pause. */
  onResumeAutomaticRestores?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const detail = sleepingReasonDetail(reason, t)
  return (
    <div
      className={cn(
        'absolute inset-0 z-40 flex items-center justify-center bg-background/70 p-2',
        !presentation && 'cursor-pointer'
      )}
      data-terminal-sleeping-pane={reason}
      onClick={presentation ? undefined : onResume}
      data-agent-hub-pane-sleep={presentation ? true : undefined}
    >
      <div
        role="status"
        className="@container scrollbar-sleek flex max-h-full w-full max-w-md flex-col gap-3 overflow-y-auto rounded-lg border border-border bg-card p-3 text-card-foreground shadow-xs [overflow-wrap:anywhere]"
      >
        <div className="flex items-center gap-3">
          <div className="hidden size-8 shrink-0 @[17rem]:flex items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
            {presentation?.pending ? (
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
            ) : (
              <Moon className="size-4" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-sm font-medium text-foreground">
              {presentation?.title ?? t('terminal.sleep.title', 'Terminal sleeping')}
            </div>
            <div className="text-xs text-muted-foreground">{presentation?.detail ?? detail}</div>
          </div>
        </div>
        {presentation?.error ? (
          <p role="alert" className="text-xs text-destructive">
            {presentation.error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-1.5">
          {onResumeAutomaticRestores ? (
            <Button
              type="button"
              size="sm"
              className="h-auto min-h-8 max-w-full whitespace-normal [overflow-wrap:anywhere] @max-[21rem]:w-full"
              variant="outline"
              onClick={(event) => {
                // Why: the pane-wide click would also resume this one pane.
                event.stopPropagation()
                onResumeAutomaticRestores()
              }}
            >
              {t(
                'auto.components.terminal.pane.TerminalSleepingPaneOverlay.resumeAutomaticRestores',
                'Resume automatic restores'
              )}
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            className="h-auto min-h-8 max-w-full whitespace-normal [overflow-wrap:anywhere] @max-[21rem]:w-full"
            disabled={presentation?.disabled}
            onClick={(event) => {
              // Why: the pane-wide click below would resume a second time.
              event.stopPropagation()
              onResume()
            }}
          >
            <Play />
            {presentation?.action ??
              (onResumeAutomaticRestores
                ? t('terminal.sleep.resumeThis', 'Resume this terminal')
                : t('auto.components.terminal.pane.TerminalSleepingPaneOverlay.resume', 'Resume'))}
          </Button>
        </div>
      </div>
    </div>
  )
}
