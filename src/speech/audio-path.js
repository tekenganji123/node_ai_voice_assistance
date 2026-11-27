import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "../..");

export const DEFAULT_AUDIO_DIR = join(projectRoot, "audio");

const MAX_SLUG_LENGTH = 48;
const TITLE_WORD_COUNT = 8;

function slugify(value) {
  const slug = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH);

  return slug || `speech-${Date.now()}`;
}

/** Short filesystem name from the spoken text (first words of the content). */
export function titleSlugFromText(text, { title } = {}) {
  const source = (title ?? text).trim();
  const words = source.split(/\s+/).filter(Boolean).slice(0, TITLE_WORD_COUNT);
  return slugify(words.join(" "));
}

export function ensureAudioDir(audioDir = DEFAULT_AUDIO_DIR) {
  mkdirSync(audioDir, { recursive: true });
  return audioDir;
}

export function resolveAudioPath(text, { audioDir = DEFAULT_AUDIO_DIR, title } = {}) {
  ensureAudioDir(audioDir);
  const base = titleSlugFromText(text, { title });
  let candidate = join(audioDir, `${base}.wav`);
  if (!existsSync(candidate)) return candidate;

  let n = 2;
  while (existsSync((candidate = join(audioDir, `${base}-${n}.wav`)))) {
    n += 1;
  }
  return candidate;
}