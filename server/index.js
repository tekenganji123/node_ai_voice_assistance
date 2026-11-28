import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { connectMongo } from "./services/mongo.js";
import chatRouter from "./routes/chat.js";
import sessionsRouter from "./routes/sessions.js";
import ttsRouter from "./routes/tts.js";

const app = express();

app.use(cors({ origin: true }));
app.use(express.json({ limit: "16mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/chat", chatRouter);
app.use("/api/sessions", sessionsRouter);
app.use("/api/tts", ttsRouter);

await connectMongo();

app.listen(config.port, () => {
  console.log(`Server listening on http://127.0.0.1:${config.port}`);
});