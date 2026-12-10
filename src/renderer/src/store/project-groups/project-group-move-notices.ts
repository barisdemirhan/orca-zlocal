import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { readIpcErrorMessage } from '@/runtime/errors/ipc-error'

export function notifyProjectGroupOnOtherHost(): void {
  toast.error(
    translate('auto.store.slices.repos.moveToGroupOtherHost', 'Could not move project to group'),
    {
      description: translate(
        'auto.store.slices.repos.moveToGroupOtherHostDesc',
        'The computer this project runs on does not have this group. A project can only join groups saved on its own computer.'
      )
    }
  )
}

export function notifyProjectMoveFailed(error?: unknown): void {
  toast.error(translate('auto.store.slices.repos.moveProjectFailed', 'Could not move project'), {
    description: readIpcErrorMessage(error)
  })
}

export function notifyProjectGroupHostUnreachable(): void {
  toast.error(
    translate('auto.store.slices.repos.moveToGroupOtherHost', 'Could not move project to group'),
    {
      description: translate(
        'auto.store.slices.repos.moveToGroupHostUnreachable',
        "Orca could not create this group on the project's computer. Try again after reconnecting."
      )
    }
  )
}
