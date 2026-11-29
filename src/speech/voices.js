/**
 * All Kokoro-82M v1.0 voices supported by kokoro-js (28 English).
 * Keep in sync with kokoro-js list_voices() / package voice pack.
 */
export const DEFAULT_KOKORO_VOICE = "af_heart";

export const KOKORO_VOICES = [
  { id: "af_heart", label: "Heart", accent: "American English", gender: "Female", grade: "A" },
  { id: "af_alloy", label: "Alloy", accent: "American English", gender: "Female", grade: "C" },
  { id: "af_aoede", label: "Aoede", accent: "American English", gender: "Female", grade: "C+" },
  { id: "af_bella", label: "Bella", accent: "American English", gender: "Female", grade: "A-" },
  { id: "af_jessica", label: "Jessica", accent: "American English", gender: "Female", grade: "D" },
  { id: "af_kore", label: "Kore", accent: "American English", gender: "Female", grade: "C+" },
  { id: "af_nicole", label: "Nicole", accent: "American English", gender: "Female", grade: "B-" },
  { id: "af_nova", label: "Nova", accent: "American English", gender: "Female", grade: "C" },
  { id: "af_river", label: "River", accent: "American English", gender: "Female", grade: "D" },
  { id: "af_sarah", label: "Sarah", accent: "American English", gender: "Female", grade: "C+" },
  { id: "af_sky", label: "Sky", accent: "American English", gender: "Female", grade: "C-" },
  { id: "am_adam", label: "Adam", accent: "American English", gender: "Male", grade: "F+" },
  { id: "am_echo", label: "Echo", accent: "American English", gender: "Male", grade: "D" },
  { id: "am_eric", label: "Eric", accent: "American English", gender: "Male", grade: "D" },
  { id: "am_fenrir", label: "Fenrir", accent: "American English", gender: "Male", grade: "C+" },
  { id: "am_liam", label: "Liam", accent: "American English", gender: "Male", grade: "D" },
  { id: "am_michael", label: "Michael", accent: "American English", gender: "Male", grade: "C+" },
  { id: "am_onyx", label: "Onyx", accent: "American English", gender: "Male", grade: "D" },
  { id: "am_puck", label: "Puck", accent: "American English", gender: "Male", grade: "C+" },
  { id: "am_santa", label: "Santa", accent: "American English", gender: "Male", grade: "D-" },
  { id: "bf_alice", label: "Alice", accent: "British English", gender: "Female", grade: "D" },
  { id: "bf_emma", label: "Emma", accent: "British English", gender: "Female", grade: "B-" },
  { id: "bf_isabella", label: "Isabella", accent: "British English", gender: "Female", grade: "C" },
  { id: "bf_lily", label: "Lily", accent: "British English", gender: "Female", grade: "D" },
  { id: "bm_daniel", label: "Daniel", accent: "British English", gender: "Male", grade: "D" },
  { id: "bm_fable", label: "Fable", accent: "British English", gender: "Male", grade: "C" },
  { id: "bm_george", label: "George", accent: "British English", gender: "Male", grade: "C" },
  { id: "bm_lewis", label: "Lewis", accent: "British English", gender: "Male", grade: "D+" },
];

const VOICE_IDS = new Set(KOKORO_VOICES.map((v) => v.id));

export function isValidKokoroVoice(id) {
  return typeof id === "string" && VOICE_IDS.has(id);
}

export function resolveKokoroVoice(requested, fallback = DEFAULT_KOKORO_VOICE) {
  if (requested && isValidKokoroVoice(requested)) return requested;
  if (fallback && isValidKokoroVoice(fallback)) return fallback;
  return DEFAULT_KOKORO_VOICE;
}