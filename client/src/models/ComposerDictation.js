import { SpeechRecognitionService } from "./SpeechRecognitionService.js";

/**
 * Real-time speech-to-text into the composer (Chrome recommended).
 */
export class ComposerDictation {
  constructor() {
    this.service = new SpeechRecognitionService();
    this.stopFn = null;
    this.baseText = "";
  }

  isSupported() {
    return this.service.isSupported();
  }

  start({ initialText = "", onInterim, onFinal, onError }) {
    this.stop();
    this.baseText = initialText.trim() ? `${initialText.trim()} ` : "";

    if (!this.service.isSupported()) {
      onError?.("Use Chrome for dictation.");
      return;
    }

    this.stopFn = this.service.start({
      onInterim: (t) => {
        onInterim?.(this.baseText + t);
      },
      onFinal: (t) => {
        if (t) {
          this.baseText += `${t.trim()} `;
          onFinal?.(this.baseText.trim());
          onInterim?.(this.baseText.trim());
        }
      },
      onError: (e) => {
        if (e !== "no-speech" && e !== "aborted") onError?.(e);
      },
    });
  }

  stop() {
    this.stopFn?.stop?.();
    this.stopFn = null;
  }
}