import {
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  Mic,
  MicOff,
  SendHorizonal,
  X,
} from "lucide-react";
import { useRef } from "react";

/** Text input + image / page URL + dictation + send. */
export default function ChatComposer({
  draftText,
  onDraftChange,
  attachments,
  onAddImages,
  onRemoveImage,
  pageLinks,
  onAddPageUrl,
  onRemovePageUrl,
  onAddCurrentPage,
  showUrlInput,
  onToggleUrlInput,
  urlDraft,
  onUrlDraftChange,
  dictating,
  interimDictation,
  onToggleDictation,
  onSend,
  disabled,
  canSend,
  mediaError,
}) {
  const fileRef = useRef(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSend || disabled) return;
    onSend();
  };

  const textareaValue = dictating
    ? interimDictation || draftText
    : draftText;

  const commitUrl = () => {
    if (onAddPageUrl(urlDraft)) {
      /* cleared in hook */
    }
  };

  return (
    <div className="composerWrap">
      {attachments.length > 0 && (
        <div className="attachPreviewRow">
          {attachments.map((a) => (
            <div key={a.id} className="attachPreview">
              <img src={a.previewUrl} alt="" />
              <button
                type="button"
                className="attachRemove"
                onClick={() => onRemoveImage(a.id)}
                aria-label="Remove image"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {pageLinks.length > 0 && (
        <div className="pageLinkRow">
          {pageLinks.map((p) => (
            <span  key={p.id} className="pageLinkChip">
              <Link2 size={14} aria-hidden />
              <span className="pageLinkText" title={p.url}>
                {p.url}
              </span>
              <button
                type="button"
                className="pageLinkRemove"
                onClick={() => onRemovePageUrl(p.id)}
                aria-label="Remove URL"
              >
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      )}

      {showUrlInput && (
        <div className="urlAttachRow fadeIn">
          <input
            type="url"
            className="urlAttachInput"
            placeholder="https://example.com"
            value={urlDraft}
            onChange={(e) => onUrlDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitUrl();
              }
            }}
            disabled={disabled}
          />
          <button
            type="button"
            className="urlAttachAddBtn"
            disabled={disabled || !urlDraft.trim()}
            onClick={commitUrl}
          >
            Add page
          </button>
        </div>
      )}

      {mediaError && <p className="composerMediaError">{mediaError}</p>}

      {dictating && (
        <p className="dictationInterim">
          <Mic size={14} className="micRecording" aria-hidden />
          Recording — tap the mic again to stop. Text updates as you speak.
        </p>
      )}

      <form className="composer composerElevated" onSubmit={handleSubmit}>
        <div className="composerToolbar">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={(e) => {
              onAddImages(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="composerIconBtn"
            disabled={disabled}
            onClick={() => fileRef.current?.click()}
            title="Attach image for vision analysis"
          >
            <ImagePlus size={20} />
          </button>
          <button
            type="button"
            className={`composerIconBtn ${showUrlInput ? "composerIconBtnActive" : ""}`}
            disabled={disabled}
            onClick={onToggleUrlInput}
            title="Attach a web page URL"
          >
            <Link2 size={20} />
          </button>
          <button
            type="button"
            className="composerIconBtn"
            disabled={disabled}
            onClick={onAddCurrentPage}
            title="Analyze this app page"
          >
            <Globe size={20} />
          </button>
          <button
            type="button"
            className={`composerIconBtn ${dictating ? "composerIconBtnActive" : ""}`}
            disabled={disabled && !dictating}
            onClick={onToggleDictation}
            aria-pressed={dictating}
            title={dictating ? "Stop recording" : "Start recording"}
            aria-label={dictating ? "Stop recording" : "Start recording"}
          >
            {dictating ? <MicOff size={20} /> : <Mic size={20} />}
          </button>
        </div>

        <textarea
          name="message"
          className="composerInput"
          placeholder="Message JARVIS… attach images or a URL for context"
          rows={2}
          disabled={disabled}
          value={textareaValue}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <button
          type="submit"
          className="sendFab"
          disabled={disabled || !canSend}
          aria-label="Send message"
        >
          {disabled ? (
            <Loader2 className="spinIcon" size={20} />
          ) : (
            <SendHorizonal size={20} />
          )}
        </button>
      </form>
    </div>
  );
}