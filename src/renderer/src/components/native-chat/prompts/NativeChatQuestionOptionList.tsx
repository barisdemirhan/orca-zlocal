import { NativeChatQuestionOptionRow } from '../NativeChatQuestionOptionRow'

/** The step's numbered options; a digit or a click picks one, Enter on a row confirms it. */
export function NativeChatQuestionOptionList({
  options,
  selected,
  disabled,
  onPick
}: {
  options: readonly { label: string; description?: string; preview?: string }[]
  selected: readonly number[]
  disabled: boolean
  onPick: (optionIndex: number, via?: 'enter') => void
}): React.JSX.Element {
  return (
    // Padded so each tile's outside focus outline clears the scroll clip.
    <div
      // The fit keeps option 1 whole before it lets the options shrink further.
      data-native-chat-dock-floor-first-item
      className="native-chat-question-card-options min-h-0 shrink-0 overflow-visible px-3.5 pt-2.5 pb-1"
    >
      <div data-native-chat-dock-content className="flex flex-col gap-1.5">
        {options.map((opt, i) => (
          <NativeChatQuestionOptionRow
            key={`${i}:${opt.label}`}
            badge={String(i + 1)}
            label={opt.label}
            description={opt.description}
            preview={opt.preview}
            selected={selected.includes(i)}
            disabled={disabled}
            onSelect={() => onPick(i)}
            onEnter={() => onPick(i, 'enter')}
          />
        ))}
      </div>
    </div>
  )
}
