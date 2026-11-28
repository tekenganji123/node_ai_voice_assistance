/**
 * Fetch WAV audio for a text chunk from POST /api/tts.
 */
export async function fetchAudio(text) {
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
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
    audioEl.src = url;
    audioEl.onended = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    audioEl.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Audio playback failed"));
    };
    audioEl.play().catch(reject);
  });
}