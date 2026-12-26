import { NativeChatQuestionOptionRow } from '../NativeChatQuestionOptionRow'

/** The step's numbered options; a digit or a click picks one, Enter on a row confirms it. */
export function NativeChatQuestionOptionList({
  options,
  selected,
  multiSelect,
  disabled,
  onPick
}: {
  options: readonly { label: string; description?: string; preview?: string }[]
  selected: readonly number[]
  multiSelect: boolean
  disabled: boolean
  onPick: (optionIndex: number, via?: 'enter') => void
}): React.JSX.Element {
  return (
    <div
      // Two choices stay in view to compare before the transcript keeps its larger share.
      data-native-chat-dock-floor-items={2}
      className="native-chat-question-card-options min-h-0 shrink-0 overflow-visible px-2 py-0.5"
    >
      <div data-native-chat-dock-content className="flex flex-col gap-0.5">
        {options.map((opt, i) => (
          <NativeChatQuestionOptionRow
            key={`${i}:${opt.label}`}
            badge={i < 9 ? String(i + 1) : undefined}
            multiSelect={multiSelect}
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
