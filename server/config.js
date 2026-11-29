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
  /** Allow run_command tool in workspace cwd (default on). */
  assistantRunCommands: process.env.ASSISTANT_RUN_COMMANDS !== "false",
  commandTimeoutMs: Number(process.env.COMMAND_TIMEOUT_MS) || 60_000,
  kokoroDefaultVoice: process.env.KOKORO_VOICE || "af_heart",
  ollamaImageModel:
    process.env.OLLAMA_IMAGE_MODEL || "x/flux2-klein:4b",
  /** ollama | openai | auto — auto tries Ollama then OpenAI if OPENAI_API_KEY is set */
  imageProvider: (process.env.IMAGE_PROVIDER || "auto").toLowerCase(),
  imageWidth: Number(process.env.IMAGE_WIDTH) || 1024,
  imageHeight: Number(process.env.IMAGE_HEIGHT) || 1024,
  openaiApiKey: process.env.OPENAI_API_KEY || "",
  openaiImageModel: process.env.OPENAI_IMAGE_MODEL || "dall-e-3",
  memoryMaxStored: Number(process.env.MEMORY_MAX_STORED) || 200,
  memoryPromptMax: Number(process.env.MEMORY_PROMPT_MAX) || 40,
  /** Max user+assistant turns sent to Ollama (most recent). */
  chatHistoryMax: Number(process.env.CHAT_HISTORY_MAX) || 24,
  ollamaNumPredict: Number(process.env.OLLAMA_NUM_PREDICT) || 512,
  ollamaNumCtx: Number(process.env.OLLAMA_NUM_CTX) || 4096,
  /** Kokoro playback speed (0.75–1.6). */
  kokoroSpeechSpeed: Number(process.env.KOKORO_SPEECH_SPEED) || 1.12,
};