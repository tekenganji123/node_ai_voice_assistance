/**
 * Server configuration from environment variables (see .env.example).
 */
export const config = {
  port: Number(process.env.PORT) || 3001,
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434",
  ollamaModel: process.env.OLLAMA_MODEL || "qwen2.5:3b",
  ollamaVisionModel: process.env.OLLAMA_VISION_MODEL || "moondream",
  mongodbUri:
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/node_ai_voice",
  /** Allow fetching localhost / 127.0.0.1 pages (this app's UI, local dev). */
  allowLocalPageFetch: process.env.ALLOW_LOCAL_PAGE_FETCH !== "false",
  pageFetchTimeoutMs: Number(process.env.PAGE_FETCH_TIMEOUT_MS) || 12_000,
  pageMaxBytes: Number(process.env.PAGE_MAX_BYTES) || 1_500_000,
  pageMaxTextChars: Number(process.env.PAGE_MAX_TEXT_CHARS) || 14_000,
};