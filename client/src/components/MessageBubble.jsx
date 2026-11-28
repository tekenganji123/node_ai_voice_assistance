import { Bot, Loader2, Square, User, Volume2 } from "lucide-react";
import CopyButton from "./CopyButton.jsx";
import FormattedMarkdown from "./FormattedMarkdown.jsx";
import TtsStatusBar from "./TtsStatusBar.jsx";

/**
 * Chat message with avatar, markdown (assistant), TTS control, enter animation.
 */
export default function MessageBubble({
  role,
  text,
  images,
  pageUrls,
  streaming,
  messageId,
  ttsPhase,
  onSpeak,
  onStopSpeak,
  ttsEnabled,
}) {
  const isUser = role === "user";
  const ttsActive = ttsPhase != null;
  const isTtsLoading = ttsPhase === "loading";

  return (
    <div
      className={`bubbleRow bubbleEnter ${isUser ? "bubbleRowUser" : "bubbleRowAssistant"}`}
      data-message-id={messageId}
    >
      <div className={`avatar ${isUser ? "avatarUser" : "avatarAssistant"}`}>
        {isUser ? <User size={18} /> : <Bot size={18} />}
      </div>

      <div className={`bubble ${isUser ? "bubbleUser" : "bubbleAssistant"}`}>
        <header className="bubbleHeader">
          <span className="bubbleLabel">{isUser ? "Teke" : "JARVIS"}</span>
          {!isUser && !streaming && text && (
            <div className="bubbleActions">
              <CopyButton text={text} label="Copy response" />
              {ttsEnabled !== false && (
                <button
                  type="button"
                  className="iconBtn"
                  title={ttsActive ? "Stop speech" : "Read aloud"}
                  onClick={ttsActive ? onStopSpeak : () => onSpeak?.(text)}
                  disabled={isTtsLoading}
                >
                  {isTtsLoading ? (
                    <Loader2 className="spinIcon" size={14} />
                  ) : ttsActive ? (
                    <Square size={14} />
                  ) : (
                    <Volume2 size={14} />
                  )}
                </button>
              )}
            </div>
          )}
        </header>

        {isUser ? (
          <>
            {images?.length > 0 && (
              <div className="bubbleImages">
                {images.map((img, i) => (
                  <img key={i} src={img.previewUrl} alt="" className="bubbleThumb" />
                ))}
              </div>
            )}
            {pageUrls?.length > 0 && (
              <ul className="bubblePageUrls">
                {pageUrls.map((url, i) => (
                  <li key={i}>
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      {url}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <p className="bubbleTextUser">{text}</p>
          </>
        ) : (
          <>
            {!text && streaming ? (
              <p className="bubbleTextPlaceholder">…</p>
            ) : (
              <>
                <FormattedMarkdown text={text} streaming={streaming} />
                <TtsStatusBar phase={ttsPhase} />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}