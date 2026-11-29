import { execFile } from "node:child_process";
import { readFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEFAULT_AUDIO_DIR, resolveAudioPath } from "./audio-path.js";
import { loadKokoro, resolveKokoroOptions } from "./kokoro.js";

/**
 * Facade over Kokoro TTS: play speech or persist WAV files under `/audio`.
 */
export class SpeechEngine {
  constructor(options = {}) {
    this.options = resolveKokoroOptions(options);
    this.audioDir = options.audioDir ?? DEFAULT_AUDIO_DIR;
  }

  async #generate(text, options = {}) {
    const tts = await loadKokoro(this.options);
    const voice = options.voice ?? this.options.defaultVoice;
    const speed = options.speed ?? 1;
    return tts.generate(text, { voice, speed });
  }

  /**
   * Synthesize `text` and play it via afplay. Resolves when playback finishes.
   * @param {string} text
   * @param {{ voice?: string }} [options]
   */
  async speak(text, options = {}) {
    const audio = await this.#generate(text, options);
    const tempFile = join(tmpdir(), `kokoro-${Date.now()}.wav`);
    await audio.save(tempFile);

    return new Promise((resolve, reject) => {
      execFile("afplay", [tempFile], (err) => {
        unlinkSync(tempFile);
        if (err) {
          console.error("Playback error:", err);
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Synthesize `text` and write a WAV under `audio/` (short name from content).
   * @param {string} text
   * @param {{ voice?: string, title?: string, filePath?: string }} [options]
   * @returns {Promise<string>}
   */
  async save(text, options = {}) {
    const audio = await this.#generate(text, options);
    const filePath =
      options.filePath ??
      resolveAudioPath(text, {
        audioDir: this.audioDir,
        title: options.title,
      });
    await audio.save(filePath);
    return filePath;
  }

  /**
   * Synthesize `text` and return WAV bytes (for HTTP responses).
   * @param {string} text
   * @param {{ voice?: string }} [options]
   * @returns {Promise<Buffer>}
   */
  async synthesizeToBuffer(text, options = {}) {
    const audio = await this.#generate(text, options);
    const tempFile = join(tmpdir(), `kokoro-${Date.now()}.wav`);
    try {
      await audio.save(tempFile);
      return readFileSync(tempFile);
    } finally {
      try {
        unlinkSync(tempFile);
      } catch {
        /* temp file may already be gone */
      }
    }
  }
}

/** Shared instance for use anywhere in the app */
export const speech = new SpeechEngine();