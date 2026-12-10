import { useImperativeHandle, type ReactNode, type Ref, type RefObject } from 'react'
import { cn } from '@/lib/class-names'
import { usePromptCardColumn } from './NativeChatPromptCollapse'
import type { NativeChatQuestionCardProps as NativeChatQuestionCardBaseProps } from './NativeChatQuestionCardParts'

export type NativeChatQuestionCardControl = {
  /** Number-key answer: picks an option; a single-select pick also advances or submits. */
  chooseOption: (optionIndex: number) => boolean
}

/** What a host that embeds the card (the Agent Hub) adds to the chat's own props. */
export type NativeChatQuestionCardHostProps = {
  /** The multiline free-text field, for hosts whose answerAccessory targets it. */
  answerTextareaRef?: RefObject<HTMLTextAreaElement | null>
  /** Rendered inside the free-text row, after the field (e.g. a dictation mic). */
  answerAccessory?: ReactNode
  /** 'embedded' drops the composer-docking chrome for hosts that frame the card themselves. */
  layout?: 'composer' | 'embedded'
  controlRef?: Ref<NativeChatQuestionCardControl>
}

export type NativeChatQuestionCardProps = NativeChatQuestionCardBaseProps &
  NativeChatQuestionCardHostProps

/** The card's column; 'embedded' drops the composer padding for hosts that frame the card. */
export function useNativeChatQuestionCardLayout(
  layout: NativeChatQuestionCardHostProps['layout'] = 'composer'
): { layout: 'composer' | 'embedded'; column: string } {
  const promptColumn = usePromptCardColumn('px-3 pb-4 sm:px-4')
  const column = layout === 'embedded' ? cn(promptColumn, 'max-w-none p-0 sm:p-0') : promptColumn
  return { layout, column }
}

/** The hub's number keys: a multi-select pick toggles; a single-select pick answers at once. */
export function useNativeChatQuestionCardControl(
  controlRef: Ref<NativeChatQuestionCardControl> | undefined,
  card: {
    blocked: boolean
    question: { options: readonly unknown[]; multiSelect: boolean }
    index: number
    selections: number[][]
    otherText: string[]
    pickOption: (optionIndex: number) => void
    cancelAutoAdvance: () => void
    setSelections: (next: number[][]) => void
    advanceOrSubmit: (sel: number[][], oth: string[]) => void
  }
): void {
  useImperativeHandle(controlRef, () => ({
    chooseOption: (optionIndex: number): boolean => {
      if (card.blocked || !card.question.options[optionIndex]) {
        return false
      }
      if (card.question.multiSelect) {
        card.pickOption(optionIndex)
        return true
      }
      // A hub number key answers at once, without the click's beat to take it back.
      card.cancelAutoAdvance()
      const next = card.selections.map((choices, qi) =>
        qi === card.index ? [optionIndex] : choices
      )
      card.setSelections(next)
      card.advanceOrSubmit(next, card.otherText)
      return true
    }
  }))
}
