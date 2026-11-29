import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { connectMongo } from "./services/mongo.js";
import { WORKSPACE_DIR, ensureWorkspace } from "./services/files.js";
import { DEFAULT_AUDIO_DIR, ensureAudioDir } from "../src/speech/audio-path.js";
import { speech } from "../src/speech/engine.js";
import { resolveKokoroVoice } from "../src/speech/voices.js";
import chatRouter from "./routes/chat.js";
import sessionsRouter from "./routes/sessions.js";
import ttsRouter from "./routes/tts.js";
import imageRouter from "./routes/image.js";
import settingsRouter from "./routes/settings.js";
import memoryRouter from "./routes/memory.js";

const app = express();

app.use(cors({ origin: true }));
app.use(express.json({ limit: "20mb" }));

await ensureWorkspace();
ensureAudioDir();

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/chat", chatRouter);
app.use("/api/sessions", sessionsRouter);
app.use("/api/tts", ttsRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/memories", memoryRouter);
app.use("/api/image", imageRouter);
app.use("/api/files", express.static(WORKSPACE_DIR));
app.use("/api/audio", express.static(DEFAULT_AUDIO_DIR));

await connectMongo();

app.listen(config.port, () => {
  console.log(`Server listening on http://127.0.0.1:${config.port}`);
  setImmediate(() => {
    const voice = resolveKokoroVoice(config.kokoroDefaultVoice);
    const speed = config.kokoroSpeechSpeed;
    speech
    .synthesizeToBuffer("Ready.", {
      voice,
      speed,
    })
    .then(() => console.log("Kokoro TTS warmed up"))
    .catch((err) =>
      console.warn("Kokoro warmup skipped:", err?.message ?? err)
    );
  });
});