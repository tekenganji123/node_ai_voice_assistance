import { Loader2, Volume2 } from "lucide-react";

/** Shown on a message while Kokoro synthesizes or plays audio. */
export default function TtsStatusBar({ phase }) {
  if (!phase) return null;

  const loading = phase === "loading";

  return (
    <div className="ttsStatusBar" role="status" aria-live="polite">
      {loading ? (
        <Loader2 className="spinIcon" size={14} aria-hidden />
      ) : (
        <Volume2 size={14} aria-hidden className="ttsPlayIcon" />
      )}
      <span>{loading ? "Synthesizing speech…" : "Speaking…"}</span>
    </div>
  );
}