import { config } from "../config.js";

/** Turn Node fetch / Ollama errors into actionable UI messages. */
export function friendlyOllamaError(err) {
  const cause = err?.cause;
  if (
    cause?.code === "ECONNREFUSED" ||
    (cause?.syscall === "connect" && String(cause?.port) === "11434")
  ) {
    return (
      "Ollama is not running. Start it with `ollama serve`, then run " +
      "`ollama pull qwen2.5:3b`" +
      (config.ollamaVisionModel ? ` and \`ollama pull ${config.ollamaVisionModel}\` for images.` : ".")
    );
  }

  if (err?.message === "fetch failed" || err?.name === "TypeError") {
    return (
      `Cannot reach Ollama at ${config.ollamaBaseUrl}. ` +
      "Check that `ollama serve` is running."
    );
  }

  return err?.message || String(err);
}

/** Quick connectivity check before chat / vision. */
export async function assertOllamaReachable() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${config.ollamaBaseUrl}/api/tags`, {
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Ollama responded with HTTP ${res.status}`);
    }
    return true;
  } catch (err) {
    throw new Error(friendlyOllamaError(err));
  } finally {
    clearTimeout(timer);
  }
}