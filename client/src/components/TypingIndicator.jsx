import { Loader2 } from "lucide-react";

/** Shown while the assistant is thinking / streaming. */
export default function TypingIndicator() {
  return (
    <div className="typingRow" aria-live="polite">
      <span className="typingDots">
        <span className="dot" />
        <span className="dot" />
        <span className="dot" />
      </span>
      <Loader2 className="spinIcon" size={16} aria-hidden />
      <span className="typingLabel">JARVIS is responding…</span>
    </div>
  );
}