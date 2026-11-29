import { config } from "../config.js";
import { friendlyOllamaError } from "../utils/ollamaErrors.js";
import { writeWorkspaceBinary } from "./files.js";

const MAX_PROMPT_CHARS = 2000;

function slugFilename(name) {
  const base =
    String(name ?? "image")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "image";
  return `images/${base}-${Date.now()}.png`;
}

/** Parse Ollama /api/generate response (JSON object or NDJSON). */
function parseOllamaImagePayload(rawText) {
  const trimmed = rawText.trim();
  if (!trimmed) throw new Error("Empty response from Ollama image model");

  const lines = trimmed.split("\n").filter((l) => l.trim());
  const candidates = lines.length > 1 ? [lines[lines.length - 1]] : [trimmed];

  for (const line of candidates) {
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch {
      continue;
    }
    if (parsed?.image) {
      return Buffer.from(parsed.image, "base64");
    }
    if (Array.isArray(parsed?.images) && parsed.images[0]) {
      return Buffer.from(parsed.images[0], "base64");
    }
  }

  throw new Error(
    "No image in Ollama response. Pull an image model, e.g. `ollama pull x/flux2-klein:4b`."
  );
}

export async function generateImageWithOllama(prompt) {
  const body = {
    model: config.ollamaImageModel,
    prompt,
    stream: false,
    width: config.imageWidth,
    height: config.imageHeight,
  };

  let res;
  try {
    res = await fetch(`${config.ollamaBaseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new Error(friendlyOllamaError(err));
  }

  const raw = await res.text();
  if (!res.ok) {
    throw new Error(
      `Ollama image error ${res.status}: ${raw.slice(0, 400) || res.statusText}`
    );
  }

  return parseOllamaImagePayload(raw);
}

export async function generateImageWithOpenAI(prompt) {
  const key = config.openaiApiKey;
  if (!key) throw new Error("OPENAI_API_KEY is not set");

  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.openaiImageModel,
      prompt,
      n: 1,
      size: `${config.imageWidth}x${config.imageHeight}`,
      response_format: "b64_json",
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data?.error?.message || `OpenAI image error ${res.status}`
    );
  }

  const b64 = data?.data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI returned no image data");
  return Buffer.from(b64, "base64");
}

/**
 * Generate PNG bytes (Ollama first; optional cloud fallback).
 */
export async function generateImageBuffer(prompt) {
  const clean = String(prompt ?? "").trim().slice(0, MAX_PROMPT_CHARS);
  if (!clean) throw new Error("prompt is required");

  const provider = config.imageProvider;

  const tryOllama = async () => generateImageWithOllama(clean);
  const tryOpenAI = async () => generateImageWithOpenAI(clean);

  if (provider === "openai") {
    return tryOpenAI();
  }

  if (provider === "ollama") {
    return tryOllama();
  }

  try {
    return await tryOllama();
  } catch (ollamaErr) {
    if (!config.openaiApiKey) throw ollamaErr;
    try {
      return await tryOpenAI();
    } catch (openaiErr) {
      throw new Error(
        `${ollamaErr.message} (OpenAI fallback also failed: ${openaiErr.message})`
      );
    }
  }
}

export async function createGeneratedImageFile(prompt, filename) {
  const buffer = await generateImageBuffer(prompt);
  const relPath = slugFilename(filename);
  const file = await writeWorkspaceBinary(relPath, buffer);
  return {
    path: file.path,
    url: file.url,
    bytes: file.bytes,
    markdown: `![${String(prompt).slice(0, 80)}](${file.url})`,
  };
}