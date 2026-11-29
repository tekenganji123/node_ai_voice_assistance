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

function splitSentences(text) {
  const plain = plainTextForSpeech(text);
  if (!plain) return [];
  return plain
    .split(SENTENCE_SPLIT)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Pipelined playback: synthesize chunk N+1 while chunk N plays.
 */
async function speakChunksPipelined(
  chunks,
  audioEl,
  { shouldStop, onPhase, voice, speed }
) {
  if (!chunks.length) return;

  onPhase?.("loading");

  let nextFetch = fetchAudio(chunks[0], voice, speed);
  for (let i = 0; i < chunks.length; i++) {
    if (shouldStop?.()) break;

    let url;
    try {
      url = await nextFetch;
    } catch (err) {
      throw err;
    }

    if (i + 1 < chunks.length) {
      nextFetch = fetchAudio(chunks[i + 1], voice, speed);
    }

    if (i === 0) onPhase?.("playing");

    if (shouldStop?.()) {
      URL.revokeObjectURL(url);
      break;
    }

    try {
      await playAudioUrl(url, audioEl);
    } catch {
      URL.revokeObjectURL(url);
      break;
    }
  }
}

/**
 * Speak the complete assistant reply (Kokoro via /api/tts), pipelined by sentence.
 */
export async function speakAssistantText(
  text,
  audioEl,
  { shouldStop, onPhase, voice, speed } = {}
) {
  const chunks = splitSentences(text);
  await speakChunksPipelined(chunks, audioEl, {
    shouldStop,
    onPhase,
    voice,
    speed,
  });
}

/**
 * Feed LLM tokens; start TTS as soon as a full sentence is available (voice calls).
 */
export function createStreamingTtsFeed(
  audioEl,
  { voice, speed, shouldStop, onFirstPlay } = {}
) {
  let buffer = "";
  let chain = Promise.resolve();
  let started = false;

  const enqueue = (sentence) => {
    const s = plainTextForSpeech(sentence);
    if (!s) return false;

    chain = chain.then(async () => {
      if (shouldStop?.()) return;
      if (!started) {
        started = true;
        onFirstPlay?.();
      }
      const url = await fetchAudio(s, voice, speed);
      try {
        if (!shouldStop?.()) {
          await playAudioUrl(url, audioEl);
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    });

    return true;
  };

  const push = (token) => {
    buffer += token;
    const parts = buffer.split(SENTENCE_SPLIT);
    if (parts.length <= 1) return false;

    let spoke = false;
    for (let i = 0; i < parts.length - 1; i++) {
      if (enqueue(parts[i])) spoke = true;
    }
    buffer = parts[parts.length - 1];
    return spoke;
  };

  const flush = async () => {
    const tail = plainTextForSpeech(buffer);
    buffer = "";
    if (tail) enqueue(tail);
    await chain;
  };

  return { push, flush };
}

export function stopAudio(audioEl) {
  audioEl.pause();
  audioEl.removeAttribute("src");
}