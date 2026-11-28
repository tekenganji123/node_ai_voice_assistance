/**
 * Browser continuous speech-to-text (Chrome recommended).
 * Supports pause/resume so speaker audio is not picked up as user speech.
 */
export class SpeechRecognitionService {
  constructor() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      this.unsupported = true;
      return;
    }
  }

  isSupported() {
    return !this.unsupported;
  }

  /**
   * @param {{ onInterim?: (t:string)=>void, onFinal?: (t:string)=>void, onError?: (e:string)=>void }} handlers
   * @returns {{ stop: () => void, pause: () => void, resume: () => void }}
   */
  start(handlers) {
    if (this.unsupported) {
      handlers.onError?.("Speech recognition not supported. Use Chrome.");
      return { stop: () => {}, pause: () => {}, resume: () => {} };
    }

    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new Recognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";

    let callActive = true;
    let paused = false;

    rec.onresult = (event) => {
      if (paused) return;

      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const part = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          handlers.onFinal?.(part.trim());
        } else {
          interim += part;
        }
      }
      if (interim) handlers.onInterim?.(interim.trim());
    };

    rec.onerror = (e) => handlers.onError?.(e.error || "recognition-error");

    // Auto-restart after silence unless paused or call ended
    rec.onend = () => {
      if (callActive && !paused) {
        try {
          rec.start();
        } catch {
          /* already started */
        }
      }
    };

    rec.start();

    return {
      stop() {
        callActive = false;
        paused = false;
        rec.onend = null;
        try {
          if (typeof rec.abort === "function") {
            rec.abort();
          } else {
            rec.stop();
          }
        } catch {
          /* already stopped */
        }
      },
      /** Pause before stop so onend does not auto-restart. */
      pause() {
        paused = true;
        rec.stop();
      },
      resume() {
        if (!callActive) return;
        if (!paused) return;
        paused = false;
        try {
          rec.start();
        } catch {
          /* already started */
        }
      },
    };
  }
}