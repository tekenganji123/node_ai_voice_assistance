import { Router } from "express";
import { config } from "../config.js";
import { DEFAULT_KOKORO_VOICE, KOKORO_VOICES } from "../../src/speech/voices.js";

const router = Router();

/** GET /api/settings/voices — Kokoro voice catalog for the UI */
router.get("/voices", (_req, res) => {
  res.json({
    default: config.kokoroDefaultVoice || DEFAULT_KOKORO_VOICE,
    voices: KOKORO_VOICES,
  });
});

export default router;