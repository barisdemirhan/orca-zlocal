// The chat row menu's management items (rename, pin, archive, tags, snooze, hand off) and the one
// small dialog the text-taking ones open. Kept apart from BotChatRowMenu so it can be dropped alone.
import React, { useState } from 'react'
import { Archive, ArchiveRestore, Clock, Pencil, Pin, PinOff, Send, Tag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ContextMenuItem } from '@/components/ui/context-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { useTranslate } from '@/i18n/use-translate'
import { useBots } from '@/lib/bot-catalog'
import type { Bot } from '../../../../shared/bot-types'
import type { BotChatTreeChat } from '../../../../shared/bots/bot-chat-tree'
import { botChatOffersDelete } from '../../../../shared/bots/bot-chat-tree'
import { normalizeBotChatTags } from '../../../../shared/bots/chat-manage/bot-chat-meta'
import { changeBotChat, handOffBotChat, snoozeBotChat } from './bot-chat-manage-actions'

export type BotChatManageDialogKind = 'rename' | 'tags' | 'snooze' | 'handoff'

const HOUR = 60 * 60 * 1000
const SNOOZES = [
  { key: 'hours', hours: 3, fallback: 'In 3 hours' },
  { key: 'tomorrow', hours: 24, fallback: 'Tomorrow' },
  { key: 'week', hours: 24 * 7, fallback: 'In a week' }
] as const

/** Home has nothing to archive or hand off; the rest of the items work on any chat. */
export function BotChatManageItems({
  bot,
  chat,
  kind,
  onDialog
}: {
  bot: Bot
  chat: BotChatTreeChat
  kind: 'dropdown' | 'context'
  onDialog: (dialog: BotChatManageDialogKind) => void
}): React.JSX.Element {
  const t = useTranslate()
  const Item = kind === 'context' ? ContextMenuItem : DropdownMenuItem
  const pinned = chat.pinnedAt !== undefined
  const archived = chat.archivedAt !== undefined
  const movable = botChatOffersDelete(chat)
  const run = (change: Parameters<typeof changeBotChat>[2]): void => {
    void changeBotChat(bot, chat, change)
  }
  return (
    <>
      <Item onSelect={() => onDialog('rename')}>
        <Pencil className="size-3.5" />
        {t('bots.chats.rename', 'Rename')}
      </Item>
      <Item onSelect={() => run({ action: pinned ? 'unpin' : 'pin' })}>
        {pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
        {pinned ? t('bots.chats.unpin', 'Unpin') : t('bots.chats.pin', 'Pin')}
      </Item>
      <Item onSelect={() => onDialog('tags')}>
        <Tag className="size-3.5" />
        {t('bots.chats.tags', 'Tags')}
      </Item>
      {movable ? (
        <>
          <Item onSelect={() => onDialog('snooze')}>
            <Clock className="size-3.5" />
            {t('bots.chats.snooze', 'Snooze')}
          </Item>
          <Item onSelect={() => onDialog('handoff')}>
            <Send className="size-3.5" />
            {t('bots.chats.handoff', 'Hand off')}
          </Item>
          <Item onSelect={() => run({ action: archived ? 'unarchive' : 'archive' })}>
            {archived ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />}
            {archived ? t('bots.chats.unarchive', 'Unarchive') : t('bots.chats.archive', 'Archive')}
          </Item>
        </>
      ) : null}
    </>
  )
}

export function BotChatManageDialog({
  bot,
  chat,
  dialog,
  onClose
}: {
  bot: Bot
  chat: BotChatTreeChat
  dialog: BotChatManageDialogKind | null
  onClose: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const titles: Record<BotChatManageDialogKind, string> = {
    rename: t('bots.chats.rename', 'Rename'),
    tags: t('bots.chats.tags', 'Tags'),
    snooze: t('bots.chats.snooze', 'Snooze'),
    handoff: t('bots.chats.handoff', 'Hand off')
  }
  return (
    <Dialog open={dialog !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-w-sm" onClick={(event) => event.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>{dialog ? titles[dialog] : ''}</DialogTitle>
          <DialogDescription>
            {chat.title || t('bots.chats.untitled', 'New chat')}
          </DialogDescription>
        </DialogHeader>
        {dialog === 'rename' ? <RenameForm bot={bot} chat={chat} onDone={onClose} /> : null}
        {dialog === 'tags' ? <TagsForm bot={bot} chat={chat} onDone={onClose} /> : null}
        {dialog === 'snooze' ? <SnoozeForm bot={bot} chat={chat} onDone={onClose} /> : null}
        {dialog === 'handoff' ? <HandoffForm bot={bot} chat={chat} onDone={onClose} /> : null}
      </DialogContent>
    </Dialog>
  )
}

type FormProps = { bot: Bot; chat: BotChatTreeChat; onDone: () => void }

function Footer({
  onDone,
  disabled,
  label
}: {
  onDone: () => void
  disabled: boolean
  label: string
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <DialogFooter>
      <Button type="button" variant="ghost" onClick={onDone}>
        {t('common.cancel', 'Cancel')}
      </Button>
      <Button type="submit" disabled={disabled}>
        {label}
      </Button>
    </DialogFooter>
  )
}

function RenameForm({ bot, chat, onDone }: FormProps): React.JSX.Element {
  const t = useTranslate()
  const [title, setTitle] = useState(chat.title)
  const submit = (event: React.FormEvent): void => {
    event.preventDefault()
    void changeBotChat(bot, chat, { action: 'rename', title: title.trim() }).then(
      (ok) => ok && onDone()
    )
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Input value={title} onChange={(event) => setTitle(event.target.value)} autoFocus />
      <Footer onDone={onDone} disabled={!title.trim()} label={t('common.save', 'Save')} />
    </form>
  )
}

function TagsForm({ bot, chat, onDone }: FormProps): React.JSX.Element {
  const t = useTranslate()
  const [text, setText] = useState((chat.tags ?? []).join(', '))
  const submit = (event: React.FormEvent): void => {
    event.preventDefault()
    const next = normalizeBotChatTags(text.split(/[\s,]+/))
    const before = chat.tags ?? []
    const added = next.filter((tag) => !before.includes(tag))
    const removed = before.filter((tag) => !next.includes(tag))
    void (async () => {
      const ok =
        (!added.length || (await changeBotChat(bot, chat, { action: 'tag', tags: added }))) &&
        (!removed.length || (await changeBotChat(bot, chat, { action: 'untag', tags: removed })))
      if (ok) {
        onDone()
      }
    })()
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Input
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={t('bots.chats.tagsPlaceholder', 'billing, urgent')}
        autoFocus
      />
      <Footer onDone={onDone} disabled={false} label={t('common.save', 'Save')} />
    </form>
  )
}

function SnoozeForm({ bot, chat, onDone }: FormProps): React.JSX.Element {
  const t = useTranslate()
  const pick = (hours: number): void => {
    void snoozeBotChat(bot, chat, Date.now() + hours * HOUR).then((ok) => ok && onDone())
  }
  return (
    <div className="flex flex-col gap-2">
      {SNOOZES.map((option) => (
        <Button
          key={option.key}
          variant="outline"
          className="justify-start"
          onClick={() => pick(option.hours)}
        >
          {t(`bots.chats.snoozeFor.${option.key}`, option.fallback)}
        </Button>
      ))}
    </div>
  )
}

function HandoffForm({ bot, chat, onDone }: FormProps): React.JSX.Element {
  const t = useTranslate()
  const others = useBots().filter((other) => other.hostId === bot.hostId && other.id !== bot.id)
  const [toBotId, setToBotId] = useState('')
  const [note, setNote] = useState('')
  const submit = (event: React.FormEvent): void => {
    event.preventDefault()
    void handOffBotChat(bot, chat, toBotId, note).then((ok) => ok && onDone())
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {others.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('bots.chats.handoffNoBots', 'There is no other bot on this computer.')}
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          {others.map((other) => (
            <Button
              key={other.id}
              type="button"
              variant={toBotId === other.id ? 'secondary' : 'ghost'}
              className="justify-start"
              onClick={() => setToBotId(other.id)}
            >
              {other.name}
            </Button>
          ))}
        </div>
      )}
      <Input
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder={t('bots.chats.handoffNote', 'Add a note (optional)')}
      />
      <Footer onDone={onDone} disabled={!toBotId} label={t('bots.chats.handoff', 'Hand off')} />
    </form>
  )
}
