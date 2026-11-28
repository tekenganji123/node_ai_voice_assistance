import { Volume2, VolumeX } from "lucide-react";
import ChatComposer from "../components/ChatComposer.jsx";
import MessageBubble from "../components/MessageBubble.jsx";
import ShadowCard from "../components/ShadowCard.jsx";
import TypingIndicator from "../components/TypingIndicator.jsx";
import { useComposerMedia } from "../viewmodels/useComposerMedia.js";

/** Main text chat area. */
export default function ChatPanel({
  messages,
  loadingHistory,
  sending,
  visionLoading,
  pageLoading,
  error,
  onSendDraft,
  autoSpeak,
  onToggleAutoSpeak,
  ttsPhase,
  onPlayMessage,
  onStopSpeak,
}) {
  const media = useComposerMedia();
  const empty = !loadingHistory && messages.length === 0;
  const contextBusy = visionLoading || pageLoading;
  const showTyping =
    sending && messages.some((m) => m.streaming) && !contextBusy;
  const ttsBusy = Boolean(ttsPhase);

  const handleSend = () => {
    const text = media.dictating
      ? media.interimDictation || media.draftText
      : media.draftText;
    onSendDraft({
      text,
      images: media.attachments.map((a) => a.base64),
      imagePreviews: media.attachments.map((a) => ({
        previewUrl: a.previewUrl,
      })),
      pageUrls: media.pageLinks.map((p) => p.url),
    });
    media.resetAfterSend();
  };

  const composerDisabled = sending || loadingHistory || ttsBusy || contextBusy;

  return (
    <div className="chatPanel">
      <div className="chatToolbar">
        <button
          type="button"
          className={`toolbarToggle ${autoSpeak ? "toolbarToggleOn" : ""}`}
          onClick={onToggleAutoSpeak}
          title={autoSpeak ? "Auto read-aloud on" : "Auto read-aloud off"}
        >
          {autoSpeak ? <Volume2 size={16} /> : <VolumeX size={16} />}
          <span>Read replies aloud</span>
        </button>
      </div>

      <div className="chatScroll">
        {loadingHistory && (
          <p className="chatEmptyHint fadeIn">Loading conversation…</p>
        )}
        {empty && (
          <div className="chatHero fadeIn">
            <div className="chatOrb chatOrbPulse" aria-hidden />
            <h2 className="chatHeroTitle">How can I assist you today?</h2>
            <p className="chatEmptyHint">
              Attach images, add a page URL, or ask JARVIS to read this app. Same
              session as Voice.
            </p>
          </div>
        )}
        {messages.map((m) => (
          <MessageBubble
            key={m.id}
            messageId={m.id}
            role={m.role}
            text={m.text}
            images={m.images}
            pageUrls={m.pageUrls}
            streaming={m.streaming}
            ttsPhase={ttsPhase?.messageId === m.id ? ttsPhase.phase : null}
            onSpeak={(text) => onPlayMessage?.(m.id, text)}
            onStopSpeak={onStopSpeak}
            ttsEnabled
          />
        ))}
        {visionLoading && (
          <p className="visionStatus fadeIn">Analyzing image(s) with vision model…</p>
        )}
        {pageLoading && (
          <p className="visionStatus fadeIn">Reading page content…</p>
        )}
        {showTyping && <TypingIndicator />}
        {error && (
          <ShadowCard className="fadeIn">
            <p className="chatError">{error}</p>
          </ShadowCard>
        )}
      </div>

      <ChatComposer
        draftText={media.draftText}
        onDraftChange={media.setDraftText}
        attachments={media.attachments}
        onAddImages={media.addImages}
        onRemoveImage={media.removeImage}
        pageLinks={media.pageLinks}
        onAddPageUrl={media.addPageUrl}
        onRemovePageUrl={media.removePageUrl}
        onAddCurrentPage={media.addCurrentPage}
        showUrlInput={media.showUrlInput}
        onToggleUrlInput={() => media.setShowUrlInput((v) => !v)}
        urlDraft={media.urlDraft}
        onUrlDraftChange={media.setUrlDraft}
        dictating={media.dictating}
        interimDictation={media.interimDictation}
        onToggleDictation={media.toggleDictation}
        onSend={handleSend}
        disabled={composerDisabled}
        canSend={media.canSend}
        mediaError={media.mediaError}
      />
    </div>
  );
}