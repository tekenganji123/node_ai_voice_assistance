import { config } from "../config.js";
import { friendlyOllamaError } from "../utils/ollamaErrors.js";

const DESCRIBE_PROMPT =
  "Describe this image concisely for a personal assistant. Mention visible text, UI, errors, people, objects, and context. Be factual; do not invent details.";

/**
 * Describe one image via Ollama vision model (e.g. llava).
 * @param {string} base64 - raw base64 (no data-URL prefix)
 */
export async function describeImage(base64, userContext = "") {
  const userText = userContext
    ? `${DESCRIBE_PROMPT}\n\nUser context: ${userContext}`
    : DESCRIBE_PROMPT;

  let res;
  try {
    res = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.ollamaVisionModel,
        messages: [{ role: "user", content: userText, images: [base64] }],
        stream: false,
      }),
    });
  } catch (err) {
    throw new Error(friendlyOllamaError(err));
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Vision model error (${config.ollamaVisionModel}): ${res.status} ${errText}`
    );
  }

  const data = await res.json();
  const content = data.message?.content?.trim();
  if (!content) {
    throw new Error("Vision model returned empty description.");
  }
  return content;
}