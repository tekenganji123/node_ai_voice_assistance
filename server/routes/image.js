import { Router } from "express";
import multer from "multer";
import { config } from "../config.js";
import { preprocessImage } from "../services/image.js";
import { describeImage } from "../services/vision.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 1 },
});

/**
 * POST /api/image/analyze
 * multipart: image=<file>, prompt?=<text>
 * or JSON: { image: "<base64 or data URL>", prompt? }
 */
router.post("/analyze", upload.single("image"), async (req, res) => {
  const prompt = String(req.body?.prompt ?? "").trim().slice(0, 1000);

  try {
    const input = req.file?.buffer?.length
      ? req.file.buffer.toString("base64")
      : req.body?.image;

    if (typeof input !== "string" || !input.trim()) {
      return res.status(400).json({
        error: "Provide an image upload (field: image) or JSON { image: base64 }",
      });
    }

    const prepared = await preprocessImage(input);
    const caption = await describeImage(prepared.base64, prompt, {
      preprocess: false,
    });

    res.json({
      caption,
      model: config.ollamaVisionModel,
      width: prepared.width,
      height: prepared.height,
      sourceWidth: prepared.sourceWidth,
      sourceHeight: prepared.sourceHeight,
    });
  } catch (err) {
    console.error("Image analysis error:", err.message);
    const unavailable = /not installed|not available|pull /i.test(err.message);
    res.status(unavailable ? 503 : 400).json({ error: err.message });
  }
});

export default router;