// The Chats tab's tag filter and its collapsed "Archived" section; apart from the panel so it can go alone.
import React, { useState } from 'react'
import { ChevronRight, Pin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'

export function BotChatTagFilter({
  tags,
  picked,
  onPick
}: {
  tags: readonly string[]
  picked: string | null
  onPick: (tag: string | null) => void
}): React.JSX.Element | null {
  const t = useTranslate()
  if (tags.length === 0) {
    return null
  }
  return (
    <div
      role="group"
      aria-label={t('bots.chats.tagFilter', 'Filter by tag')}
      className="flex flex-wrap gap-1 px-0.5 pb-2"
    >
      {tags.map((tag) => (
        <Button
          key={tag}
          variant={picked === tag ? 'secondary' : 'ghost'}
          size="xs"
          aria-pressed={picked === tag}
          onClick={() => onPick(picked === tag ? null : tag)}
        >
          #{tag}
        </Button>
      ))}
    </div>
  )
}

export function BotChatsArchived<T extends { chatId: string }>({
  chats,
  renderChat
}: {
  chats: readonly T[]
  renderChat: (chat: T) => React.ReactNode
}): React.JSX.Element | null {
  const t = useTranslate()
  const [open, setOpen] = useState(false)
  if (chats.length === 0) {
    return null
  }
  return (
    <div className="pt-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-1 px-2 pt-2.5 pb-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronRight className={cn('size-3 transition-transform', open && 'rotate-90')} />
        {t('bots.chats.archived', 'Archived')} · {chats.length}
      </button>
      {open
        ? chats.map((chat) => <React.Fragment key={chat.chatId}>{renderChat(chat)}</React.Fragment>)
        : null}
    </div>
  )
}

/** A small pin beside a pinned chat's title. */
export function BotChatPinMark({ pinnedAt }: { pinnedAt?: number }): React.JSX.Element | null {
  const t = useTranslate()
  return pinnedAt === undefined ? null : (
    <Pin
      aria-label={t('bots.chats.pinned', 'Pinned')}
      className="size-3 shrink-0 text-muted-foreground"
    />
  )
}
