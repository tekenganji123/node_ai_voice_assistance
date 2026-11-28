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
 * Speak assistant text sentence-by-sentence (Kokoro via /api/tts).
 */
export async function speakAssistantText(
  text,
  audioEl,
  { shouldStop, onPhase } = {}
) {
  const plain = plainTextForSpeech(text);
  if (!plain) return;

  const chunks = plain
    .split(SENTENCE_SPLIT)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const chunk of chunks) {
    if (shouldStop?.()) break;
    onPhase?.("loading");
    const url = await fetchAudio(chunk);
    if (shouldStop?.()) {
      URL.revokeObjectURL(url);
      break;
    }
    onPhase?.("playing");
    try {
      await playAudioUrl(url, audioEl);
    } catch {
      URL.revokeObjectURL(url);
      break;
    }
  }
}

export function stopAudio(audioEl) {
  audioEl.pause();
  audioEl.removeAttribute("src");
}