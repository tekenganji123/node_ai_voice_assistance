import { Router } from "express";
import { speech } from "../../src/speech/engine.js";
import { config } from "../config.js";
import {
  isValidKokoroVoice,
  resolveKokoroVoice,
} from "../../src/speech/voices.js";

const router = Router();

/** POST /api/tts — body: { text, voice? } → audio/wav */
router.post("/", async (req, res) => {
  const text = req.body?.text?.trim();
  if (!text) {
    return res.status(400).json({ error: "text is required" });
  }

  const rawVoice = req.body?.voice;
  if (rawVoice != null && rawVoice !== "" && !isValidKokoroVoice(rawVoice)) {
    return res.status(400).json({ error: "invalid Kokoro voice id" });
  }

  const voice = resolveKokoroVoice(rawVoice, config.kokoroDefaultVoice);

  try {
    const buffer = await speech.synthesizeToBuffer(text, { voice });
    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("X-Kokoro-Voice", voice);
    res.send(buffer);
  } catch (err) {
    console.error("TTS error:", err);
    res.status(500).json({ error: "TTS failed" });
  }
});

export default router;