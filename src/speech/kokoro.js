import { KokoroTTS } from "kokoro-js";

export const DEFAULT_MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
import { DEFAULT_KOKORO_VOICE } from "./voices.js";

export const DEFAULT_VOICE = DEFAULT_KOKORO_VOICE;

const caches = new Map();

export function resolveKokoroOptions(options = {}) {
  return {
    modelId: options.modelId ?? DEFAULT_MODEL_ID,
    dtype: options.dtype ?? "q8",
    device: options.device ?? "cpu",
    localFilesOnly: options.localFilesOnly ?? true,
    defaultVoice: options.defaultVoice ?? DEFAULT_VOICE,
  };
}

function cacheKey(resolved) {
  return JSON.stringify({
    modelId: resolved.modelId,
    dtype: resolved.dtype,
    device: resolved.device,
    localFilesOnly: resolved.localFilesOnly,
  });
}

export function loadKokoro(options = {}) {
  const resolved = resolveKokoroOptions(options);
  const key = cacheKey(resolved);

  if (!caches.has(key)) {
    const promise = KokoroTTS.from_pretrained(resolved.modelId, {
      dtype: resolved.dtype,
      device: resolved.device,
      local_files_only: resolved.localFilesOnly,
    });
    caches.set(key, promise);
  }

  return caches.get(key);
}