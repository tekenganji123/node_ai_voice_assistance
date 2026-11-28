import { Router } from "express";
import { speech } from "../../src/speech/engine.js";

const router = Router();

/** POST /api/tts — body: { text } → audio/wav */
router.post("/", async (req, res) => {
  const text = req.body?.text?.trim();
  if (!text) {
    return res.status(400).json({ error: "text is required" });
  }

  try {
    const buffer = await speech.synthesizeToBuffer(text);
    res.setHeader("Content-Type", "audio/wav");
    res.send(buffer);
  } catch (err) {
    console.error("TTS error:", err);
    res.status(500).json({ error: "TTS failed" });
  }
});

export default router;