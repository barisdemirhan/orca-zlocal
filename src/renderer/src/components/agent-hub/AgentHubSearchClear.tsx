import type { RefObject } from 'react'
import { X } from 'lucide-react'
import { translate } from '@/i18n/i18n'

export function AgentHubSearchClear({
  query,
  onQueryChange,
  inputRef
}: {
  query: string
  onQueryChange: (query: string) => void
  inputRef: RefObject<HTMLInputElement | null>
}): React.JSX.Element | null {
  if (!query) {
    return null
  }
  const label = translate('agentHub.search.clear', 'Clear search')
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      // Keeps focus in the input so the popover does not treat this as an outside click.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        onQueryChange('')
        inputRef.current?.focus()
      }}
      className="grid size-5 shrink-0 place-items-center rounded text-muted-foreground/70 hover:bg-foreground/[0.06] hover:text-foreground"
    >
      <X className="size-3.5" />
    </button>
  )
}
