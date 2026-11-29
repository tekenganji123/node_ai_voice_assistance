import { stat } from "node:fs/promises";
import { basename } from "node:path";
import { config } from "../config.js";
import { speech } from "../../src/speech/engine.js";
import { resolveKokoroVoice } from "../../src/speech/voices.js";

const MAX_AUDIO_TEXT = 3000;

/** Synthesize speech with Kokoro and save it as a WAV in the audio library. */
export async function createAudioFile(text, title, { voice: requestedVoice } = {}) {
  const clean = String(text ?? "").trim();
  if (!clean) throw new Error("text is required");
  if (clean.length > MAX_AUDIO_TEXT) {
    throw new Error(`text is too long (max ${MAX_AUDIO_TEXT} characters)`);
  }

  const cleanTitle =
    typeof title === "string" && title.trim()
      ? title.trim().slice(0, 80)
      : undefined;

  const voice = resolveKokoroVoice(requestedVoice, config.kokoroDefaultVoice);
  const filePath = await speech.save(clean, { title: cleanTitle, voice });
  const info = await stat(filePath);
  const name = basename(filePath);

  return {
    path: `audio/${name}`,
    bytes: info.size,
    url: `/api/audio/${encodeURIComponent(name)}`,
  };
}