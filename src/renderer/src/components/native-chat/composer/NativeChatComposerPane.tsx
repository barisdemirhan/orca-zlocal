/* eslint-disable max-lines -- Why: the personal Agent Hub Orb binding, voice gate and mirror settings sit on top of upstream's composer, already near the limit. */
import { usePublishAgentHubMirrorSettings } from '../../agent-hub/use-publish-agent-hub-mirror-chat'
import { agentHubComposerFooter } from '../../agent-hub/AgentHubOrbComposerFooter'
import { useNativeChatComposerEditSession } from '../queue/editing/use-native-chat-composer-edit-session'
import { useNativeChatComposerNotice } from './controls/use-native-chat-composer-notice'
import { useNativeChatMobileHoldNotice } from '../host-access/use-native-chat-mobile-hold-notice'
import { forwardRef, useCallback, useContext, useLayoutEffect, useRef } from 'react'
import { NativeChatMarkdownImageOwnerContext } from '../media/images/native-chat-markdown-image-owner'
import { useNativeChatComposerCaret } from './editor/use-native-chat-composer-caret'
import { useNativeChatComposerInterrupt } from './submit/use-native-chat-composer-interrupt'
import { useNativeChatContextUsageSummary } from '../usage/use-native-chat-context-usage-summary'
import { useNativeChatDraft } from '../drafts/use-native-chat-draft'
import { useNativeChatDraftEvents } from './editor/use-native-chat-draft-events'
import { useNativeChatComposerRecall } from '../drafts/use-native-chat-composer-recall'
import { useNativeChatLaunchDraftAdoption } from '../drafts/use-native-chat-launch-draft-adoption'
import { useNativeChatComposerMentions } from '../native-chat-composer-room'
import { NativeChatComposerRoomProvider } from '../NativeChatComposerRoomProvider'
import { useWorkspaceProps } from './controls/NativeChatComposerDetails'
import { NativeChatComposerField } from './editor/NativeChatComposerField'
import { useNativeChatComposerAttachments } from '../attachments/chips/use-native-chat-composer-attachments'
import { nativeChatComposerSendState } from './submit/native-chat-composer-send-state'
import { useNativeChatSteerChordPreview } from './controls/use-native-chat-steer-chord-preview'
import { useNativeChatComposerPasteIntake } from './editor/use-native-chat-composer-paste-intake'
import { useNativeChatFileDrops } from '../attachments/intake/use-native-chat-file-drops'
import { useNativeChatComposerKeyDown } from './editor/use-native-chat-composer-keydown'
import { useNativeChatSendLifecycle } from '../session/terminal/send/use-native-chat-send-lifecycle'
import { useNativeChatComposerSessionOptions } from './controls/use-native-chat-composer-session-options'
import * as Dictation from './editor/use-native-chat-dictation'
import { useNativeChatPtyComposerSend } from './submit/use-native-chat-pty-composer-send'
import { useNativeChatStructuredComposerSend } from './submit/use-native-chat-structured-composer-send'
import { useImeEnterGestureOwnership } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import { useNativeChatComposerAppMenuSelection } from './focus/use-native-chat-composer-app-menu-selection'
import { useNativeChatComposerSubmit } from './submit/use-native-chat-composer-submit'
import { useNativeChatComposerCommandPicker } from './pickers/use-native-chat-composer-command-picker'
import { useAgentHubOrbComposerBinding } from '../../agent-hub/agent-hub-orb-composer'
import {
  useNativeChatComposerVoiceGatedSend,
  useNativeChatComposerVoiceHoldsInput
} from '../use-native-chat-composer-orb-voice-gate'
import { useUploadNotices as useUp } from '../attachments/uploads/native-chat-upload-refusal-copy'
import type * as C from './native-chat-composer-types'

/** Send through the chat’s structured transport or verified PTY route, with agent-aware autocomplete and image handling. */
export const NativeChatComposerPane = forwardRef<
  C.NativeChatComposerHandle,
  C.NativeChatComposerProps
>(function NativeChatComposerPane(
  {
    terminalTabId,
    room,
    editSession,
    paneKey,
    draftScopeKey = paneKey,
    targetPtyId,
    agent,
    canSend = true,
    unavailableHint,
    isWorking = false,
    isStopping = false,
    afterStop,
    onStop,
    escapeStops = true,
    onOptimisticSend,
    optimisticSendOutcome,
    onOptimisticSendCanceled,
    onSlashCommand,
    onSubmitted,
    answerCommandLocally,
    onSwitchToTerminal,
    launchSeed,
    structuredTransport,
    steerHead,
    recallSource,
    inputOwnedByCard = false,
    notices: chatNotices,
    workspacePending: pending = false,
    launchPrompt
  },
  ref
): React.JSX.Element {
  // Own drafts and attachments by pane/conversation so reconnect PTY replacement and UI mode changes cannot discard unsent input.
  const voiceHoldsInput = useNativeChatComposerVoiceHoldsInput()
  const imeEnterGesture = useImeEnterGestureOwnership()
  const { draft, setDraft, flushDraftAppends } = useNativeChatDraft(
    draftScopeKey,
    imeEnterGesture.isComposing
  )
  const caretState = useNativeChatComposerCaret(draftScopeKey, draft.length)
  const { caret, setCaret, activeSuggestion, setActiveSuggestion } = caretState
  useNativeChatLaunchDraftAdoption({
    terminalTabId,
    agent,
    launchSeed,
    draft,
    setDraft,
    setCaret
  })
  const { notices, setNotice } = useNativeChatComposerNotice(
    chatNotices,
    useNativeChatMobileHoldNotice(structuredTransport ? null : targetPtyId, canSend),
    draftScopeKey,
    draft
  )
  const { textareaRef } = useNativeChatComposerAppMenuSelection(imeEnterGesture.isComposing)
  const recall = useNativeChatComposerRecall({
    draft,
    source: recallSource,
    inputRef: textareaRef,
    scopeKey: draftScopeKey
  })
  const { cancelPendingSends, trackPendingSend } = useNativeChatSendLifecycle(
    terminalTabId,
    targetPtyId,
    onOptimisticSendCanceled,
    { inputOwnedByCard, onPendingSendRetired: optimisticSendOutcome?.reject }
  )

  // Why inputOwnedByCard: the hidden field can still hold keyboard focus for a frame.
  const [hasPty, disabled] = structuredTransport
    ? [true, !canSend || unavailableHint !== undefined || voiceHoldsInput]
    : [targetPtyId !== null, targetPtyId === null || !canSend || inputOwnedByCard]
  const attachDisabled =
    disabled ||
    (structuredTransport?.runtime === 'remote' && structuredTransport.sessionPending === true)

  const { picker, orcaCommands, sideChat, sideChatOpening, sideChatSent } =
    useNativeChatComposerCommandPicker({
      mode: editSession ? 'edit' : launchPrompt || pending ? 'launch' : undefined,
      agent,
      terminalTabId,
      draftScopeKey,
      draft,
      caret,
      recalledFromHistory: recall.active,
      disabled,
      isComposing: imeEnterGesture.isComposing,
      room,
      structuredTransport,
      editor: { textareaRef, setDraft, setCaret, setActiveSuggestion },
      setNotice
    })
  const { classifySend, clearSkillOrigin, completeItem, dismiss, handleDraftOrCaretChange } = picker
  const mentions = useNativeChatComposerMentions(room, draft, picker, {
    terminalTabId,
    structuredWorktreeId: structuredTransport?.worktreeId,
    caret,
    notices
  })
  const { autocomplete } = mentions

  const resolveTarget = useCallback(
    () => (targetPtyId ? { ptyId: targetPtyId } : null),
    [targetPtyId]
  )

  const attachments = useNativeChatComposerAttachments({
    attachmentScopeKey: draftScopeKey,
    allowWithoutTarget: Boolean(structuredTransport),
    acceptsImages: structuredTransport?.acceptsImages !== false,
    imageReferences: Boolean(structuredTransport),
    caret,
    disabled,
    isComposing: imeEnterGesture.isComposing,
    resolveTarget,
    textareaRef,
    setCaret,
    setDraft,
    setNotice
  })
  const { imageAttachments, attachResolvedPaths, clearImageAttachments } = attachments
  const imageOwner = useContext(NativeChatMarkdownImageOwnerContext)
  const up = useUp(draftScopeKey, draft, attachments, mentions, textareaRef, structuredTransport)

  const fileDrops = useNativeChatFileDrops({
    paneKey,
    draftScopeKey,
    targetPtyId,
    structuredTransport,
    terminalTabId,
    structuredWorktreeId: structuredTransport?.worktreeId,
    structuredSession: structuredTransport,
    disabled,
    attachResolvedPaths,
    pendingChips: attachments.pendingChips,
    setNotice
  })

  const localHandle = useRef<C.NativeChatComposerHandle>(null)
  const root = useRef<HTMLDivElement>(null)
  const handlePasteEvent = useNativeChatComposerPasteIntake({
    handleRef: localHandle,
    resend: (text, imagePaths) => !structuredTransport && sendPty({ text, imagePaths }),
    draftScopeKey,
    paneKey,
    targetPtyId,
    structuredTransport,
    textareaRef,
    isComposing: imeEnterGesture.isComposing,
    caret,
    setDraft,
    setCaret,
    setActiveSuggestion,
    agent,
    disabled,
    fileDrops,
    attachments,
    setNotice
  })

  const dictation = Dictation.useNativeChatDictation(textareaRef, disabled)
  // What option commands and PTY sends share to reach, and read, the agent's input line.
  const ptyCommandTarget = {
    agent,
    disabled,
    resolveTarget,
    onSlashCommand,
    onSubmitted,
    readTerminalDraft: launchSeed?.readTerminalDraft
  }
  const sessionOptions = useNativeChatComposerSessionOptions({
    ...ptyCommandTarget,
    terminalTabId,
    targetPtyId,
    onSwitchToTerminal,
    paneKey,
    structuredTransport
  })
  const contextUsageSummary = useNativeChatContextUsageSummary(structuredTransport)
  const workspace = useWorkspaceProps(terminalTabId, structuredTransport, isWorking)
  usePublishAgentHubMirrorSettings(
    { terminalTabId, structuredTransport, isWorking },
    sessionOptions,
    contextUsageSummary
  )

  // What every send does to the box once it takes the draft.
  const draftEdits = { setDraft, setCaret, clearSkillOrigin }
  const sendStructured = useNativeChatStructuredComposerSend({
    agent,
    draftScopeKey,
    imageAttachments,
    structuredTransport,
    isComposing: imeEnterGesture.isComposing,
    classifySend,
    ...draftEdits
  })

  const ptyCommandRouting = {
    ...ptyCommandTarget,
    ...sessionOptions.ptyCommandRouting,
    answerCommandLocally,
    trackPendingSend,
    ...draftEdits,
    clearImageAttachments,
    setNotice
  }
  const sendPty = useNativeChatPtyComposerSend({
    draftScopeKey,
    ...ptyCommandRouting,
    draft,
    imageAttachments,
    launchDraft: launchSeed?.launchDraft,
    launchDraftResolved: launchSeed?.launchDraftResolved === true,
    classifySend,
    onOptimisticSend,
    optimisticSendOutcome,
    terminalTabId
  })
  const { goalMode, ...submission } = useNativeChatComposerSubmit({
    agent,
    textareaRef,
    structuredTransport,
    draftScopeKey,
    draft,
    caret,
    imageAttachments,
    disabled,
    ...mentions.submitHold,
    sendPty,
    sendStructured,
    submitEmpty: launchPrompt?.onEmptySubmit,
    orcaCommands: pending || launchPrompt ? undefined : orcaCommands,
    setDraft,
    setCaret
  })
  const sendMessage = useNativeChatComposerVoiceGatedSend(submission.send)

  const { sendHeld, ...sendButton } = nativeChatComposerSendState({
    agent,
    draft,
    messageDelivery: submission.messageDelivery,
    imageAttachments,
    pastedTextSaving: attachments.pastedTextSaving,
    disabled,
    structuredTransport,
    editSession,
    isWorking,
    canStop: hasPty && onStop !== undefined,
    orcaCommand: submission.orcaCommand,
    goalMode: goalMode.active,
    ...mentions.sendHold,
    sideChatOpening: !pending && !launchPrompt && sideChatOpening(draft),
    sideChatSent: !pending && !launchPrompt && sideChatSent(draft)
  })

  const { send, chooseEditItem, fieldOverrides, dispatchPickerCommand } =
    useNativeChatComposerEditSession({
      editSession,
      root,
      handle: localHandle,
      ref,
      draftScopeKey,
      agent,
      disabled,
      sendHeld,
      ...picker,
      structuredTransport,
      sendStructured,
      ptyCommandRouting: { ...ptyCommandRouting, setActiveSuggestion },
      setNotice,
      submission: { ...submission, send: sendMessage, goalActive: goalMode.active }
    })
  useAgentHubOrbComposerBinding(textareaRef, send, !disabled)

  const interrupt = useNativeChatComposerInterrupt({
    inert: inputOwnedByCard,
    cancelPendingSends,
    isWorking,
    onStop,
    resolveTarget
  })

  const pickerOpen = autocomplete.mode !== 'none'
  const steerChord = useNativeChatSteerChordPreview(root, sendButton, steerHead, send, pickerOpen)

  const sendDraft: typeof send = (intent) => (up.clearRefusals(), send(intent))
  const handleKeyDown = useNativeChatComposerKeyDown({
    inputRef: textareaRef,
    autocomplete: autocomplete,
    mentionFiles: mentions.mentionFiles,
    completeMention: mentions.chooseMention,
    mentionKey: mentions.handleKey,
    activeSuggestion,
    draft,
    recall: editSession ? undefined : recall.recall,
    isComposing: imeEnterGesture.isComposing,
    completePickerItem: editSession ? chooseEditItem : goalMode.interceptPick(completeItem),
    dispatchPickerCommand: editSession
      ? chooseEditItem
      : goalMode.interceptPick(orcaCommands.interceptPick(dispatchPickerCommand)),
    dismissPicker: dismiss,
    interrupt: editSession?.cancel ?? (escapeStops ? interrupt : undefined),
    send: sendDraft,
    hasAttachments: imageAttachments.length > 0,
    ...(!editSession && steerHead ? { steerHead } : {}),
    chordSteersHead: sendButton.chordSteersHead,
    alternateSend: sendButton.alternateSend,
    chordHold: steerChord.hold,
    setActiveSuggestion: picker.navigateSuggestion,
    setDraft,
    setCaret
  })

  const draftEvents = useNativeChatDraftEvents({
    draft,
    setDraft,
    setCaret,
    setActiveSuggestion,
    handleDraftOrCaretChange,
    flushDraftAppends,
    flushPendingAttachments: attachments.flushPendingAttachments
  })

  const hasNotices = up.notices.length > 0
  useLayoutEffect(() => {
    const sibling = root.current?.parentElement
    if (sibling?.hasAttribute('data-native-chat-composer-dock-sibling')) {
      sibling.toggleAttribute('data-composer-has-notices', hasNotices)
    }
  }, [hasNotices])
  return (
    <div
      ref={root}
      data-native-chat-composer-scope={draftScopeKey}
      data-composer-has-notices={hasNotices ? '' : undefined}
    >
      <NativeChatComposerRoomProvider mentions={mentions} uploadCtx={up.uploadCtx}>
        <NativeChatComposerField
          draftScopeKey={draftScopeKey}
          positionTarget={editSession ? undefined : terminalTabId}
          textareaRef={textareaRef}
          sideChat={sideChat}
          draft={draft}
          disabled={disabled}
          hasPty={hasPty}
          canSend={canSend}
          placeholderHint={unavailableHint}
          idleHint={afterStop ? undefined : mentions.hint}
          autocomplete={autocomplete}
          mentionFiles={mentions.listed}
          activeSuggestion={mentions.activeIndex ?? activeSuggestion}
          notices={up.notices}
          imageAttachments={imageAttachments}
          numberImages={Boolean(structuredTransport)}
          attachmentEnvironmentId={structuredTransport?.runtimeEnvironmentId ?? undefined}
          terminalHost={structuredTransport ? undefined : imageOwner?.runtimeContext}
          {...sendButton}
          isWorking={isWorking}
          isStopping={isStopping}
          afterStop={afterStop}
          attachDisabled={attachDisabled}
          {...Dictation.nativeChatDictationFieldProps(dictation)}
          imeEnterGesture={imeEnterGesture}
          {...draftEvents}
          onKeyDown={handleKeyDown}
          onPaste={handlePasteEvent}
          pickerListboxId={picker.listboxId}
          onChoosePickerItem={goalMode.interceptPick(orcaCommands.interceptPick(completeItem))}
          goalMode={goalMode}
          onRetrySkills={picker.retrySkills}
          onChooseMentionFile={mentions.chooseMention}
          onRemoveImageAttachment={attachments.removeImageAttachment}
          onAttach={fileDrops.pickAttachments}
          onSend={sendDraft}
          steerPreview={steerChord.preview}
          onSteerPreview={steerChord.runPreview}
          onStop={interrupt}
          sessionOptionsSurface={sessionOptions.surface}
          sessionOptionsSnapshot={sessionOptions.snapshot}
          contextUsage={contextUsageSummary}
          sessionOptionsPickerRequest={structuredTransport?.optionPickerRequest ?? null}
          harnessSwitch={structuredTransport?.harnessSwitch ?? null}
          agent={agent}
          launchPrompt={launchPrompt}
          workspaceFooter={agentHubComposerFooter(workspace, !editSession && !launchPrompt)}
          {...fieldOverrides}
        />
      </NativeChatComposerRoomProvider>
    </div>
  )
})
