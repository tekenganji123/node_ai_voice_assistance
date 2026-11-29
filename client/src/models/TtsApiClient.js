/**
 * Fetch WAV audio for a text chunk from POST /api/tts.
 */
export async function fetchAudio(text, voice, speed) {
  const body = { text, voice: voice || "af_heart" };
  if (speed != null && speed !== 1) body.speed = speed;
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`TTS HTTP ${res.status}`);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

/** Play audio from blob URL; resolves when playback ends or is stopped. */
export function playAudioUrl(url, audioEl) {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      audioEl.onended = null;
      audioEl.onerror = null;
      audioEl.onpause = null;
    };
    audioEl.onended = () => {
      cleanup();
      URL.revokeObjectURL(url);
      resolve();
    };
    audioEl.onerror = () => {
      cleanup();
      URL.revokeObjectURL(url);
      reject(new Error("Audio playback failed"));
    };
    audioEl.onpause = () => {
      if (audioEl.ended) return;
      cleanup();
      URL.revokeObjectURL(url);
      resolve();
    };
    audioEl.src = url;
    audioEl.play().catch((err) => {
      cleanup();
      reject(err);
    });
  });
}