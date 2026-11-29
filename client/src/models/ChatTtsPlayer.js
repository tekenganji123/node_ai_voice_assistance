import { fetchAudio, playAudioUrl } from "./TtsApiClient.js";

const SENTENCE_SPLIT = /(?<=[.!?])\s+/;

/** Strip markdown so TTS sounds natural. */
export function plainTextForSpeech(text) {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/[_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Speak the complete assistant reply (Kokoro via /api/tts).
 * All chunks are synthesized first so speech never starts mid-stream.
 */
export async function speakAssistantText(
  text,
  audioEl,
  { shouldStop, onPhase, voice } = {}
) {
  const plain = plainTextForSpeech(text);
  if (!plain) return;

  const chunks = plain
    .split(SENTENCE_SPLIT)
    .map((s) => s.trim())
    .filter(Boolean);

  onPhase?.("loading");
  let urls = [];
  try {
    urls = await Promise.all(
      chunks.map((chunk) => fetchAudio(chunk, voice))
    );
  } catch (err) {
    urls.forEach((url) => URL.revokeObjectURL(url));
    throw err;
  }

  if (shouldStop?.()) {
    urls.forEach((url) => URL.revokeObjectURL(url));
    return;
  }

  onPhase?.("playing");
  try {
    for (const url of urls) {
      if (shouldStop?.()) break;
      try {
        await playAudioUrl(url, audioEl);
      } catch {
        break;
      }
    }
  } finally {
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}

export function stopAudio(audioEl) {
  audioEl.pause();
  audioEl.removeAttribute("src");
}