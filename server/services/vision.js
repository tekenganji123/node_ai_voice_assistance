import { config } from "../config.js";
import { friendlyOllamaError } from "../utils/ollamaErrors.js";
import { parseImageInput, preprocessImage } from "./image.js";

const CAPTION_PROMPT =
  "Describe this image in detail. Mention visible text, UI elements, people, objects, colors, and the overall context. Be factual; do not invent details.";

// Moondream ignores question-style prompts and answers only caption prompts;
// the text model interprets the caption against the user's actual question.
const captionOnlyModel = /moondream/i.test(config.ollamaVisionModel);

function buildPrompts(userContext) {
  if (captionOnlyModel) return [CAPTION_PROMPT];
  const prompts = [];
  if (userContext) {
    prompts.push(`${CAPTION_PROMPT}\n\nUser context: ${userContext}`);
  }
  prompts.push(CAPTION_PROMPT);
  return prompts;
}

async function requestCaption(imageBase64, prompt) {
  let res;
  try {
    res = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(120_000),
      body: JSON.stringify({
        model: config.ollamaVisionModel,
        messages: [{ role: "user", content: prompt, images: [imageBase64] }],
        stream: false,
        options: { num_ctx: 2048, num_predict: 180, temperature: 0.2 },
      }),
    });
  } catch (err) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      throw new Error(
        `Vision model "${config.ollamaVisionModel}" timed out. Try a smaller image or model.`
      );
    }
    throw new Error(friendlyOllamaError(err));
  }

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 404 || /not found|pull/i.test(errText)) {
      throw new Error(
        `Vision model "${config.ollamaVisionModel}" is not installed. Run: ollama pull ${config.ollamaVisionModel}`
      );
    }
    throw new Error(
      `Vision model error (${config.ollamaVisionModel}): ${res.status} ${errText}`
    );
  }

  const data = await res.json();
  return data.message?.content?.trim() ?? "";
}

/**
 * Describe one image via Ollama vision model (e.g. moondream, llava).
 * @param {string} base64 - raw base64 (no data-URL prefix)
 */
export async function describeImage(base64, userContext = "", { preprocess = true } = {}) {
  let imageBase64 = parseImageInput(base64).base64;
  if (preprocess) {
    try {
      imageBase64 = (await preprocessImage(base64)).base64;
    } catch (err) {
      console.warn("Vision preprocess failed, using original image:", err.message);
    }
  }

  for (const prompt of buildPrompts(userContext)) {
    const caption = await requestCaption(imageBase64, prompt);
    if (caption) return caption;
  }
  throw new Error("Vision model returned empty description.");
}