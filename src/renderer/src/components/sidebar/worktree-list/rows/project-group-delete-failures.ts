import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import type { DeleteProjectGroupWithContainedProjectsResult } from '@/store/repos/repo-state'

function reportProjectGroupDeleteFailures(result: {
  status: string
  failedProjectRemovals: readonly unknown[]
  requestedProjectIds: readonly unknown[]
}): void {
  // Why: a missing group is already the desired end state, so only a real delete failure warrants a toast.
  if (result.status === 'group-delete-failed') {
    toast.error(
      translate('auto.components.sidebar.WorktreeList.groupDeleteFailed', 'Failed to delete group'),
      {
        description: translate(
          'auto.components.sidebar.WorktreeList.groupDeleteFailedDesc',
          'Something went wrong while deleting the group. No projects were removed.'
        )
      }
    )
    return
  }
  if (result.status === 'deleted-group' && result.failedProjectRemovals.length > 0) {
    const requestedCount = result.requestedProjectIds.length
    toast.error(
      translate(
        'auto.components.sidebar.WorktreeList.b667b59632',
        'Some projects could not be removed from Orca'
      ),
      {
        description: translate(
          'auto.components.sidebar.WorktreeList.groupProjectsRemained',
          '{{remaining}} of {{count}} contained projects remained after deleting the group.',
          {
            remaining: result.failedProjectRemovals.length,
            count: requestedCount,
            defaultValue_one:
              '{{remaining}} of {{count}} contained project remained after deleting the group.'
          }
        )
      }
    )
  }
}

export function reportProjectGroupHeaderDeleteFailures(
  results: readonly DeleteProjectGroupWithContainedProjectsResult[]
): void {
  const failedCount = results.filter(({ status }) => status === 'group-delete-failed').length
  if (failedCount > 0 && failedCount < results.length) {
    toast.error(
      translate(
        'auto.components.sidebar.WorktreeList.groupDeletePartial',
        'Could not delete the group on every computer'
      ),
      {
        description: translate(
          'auto.components.sidebar.WorktreeList.groupDeletePartialDesc',
          'The group is still on a computer Orca could not reach. Delete it again after reconnecting.'
        )
      }
    )
    results
      .filter(({ status }) => status !== 'group-delete-failed')
      .forEach(reportProjectGroupDeleteFailures)
    return
  }
  results.forEach(reportProjectGroupDeleteFailures)
}
