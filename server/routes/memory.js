import { Router } from "express";
import {
  clearAllMemories,
  deleteMemoryById,
  listMemories,
} from "../services/memory.js";

const router = Router();

/** GET /api/memories — for Settings UI */
router.get("/", async (_req, res) => {
  const rows = await listMemories();
  res.json({
    memories: rows.map((m) => ({
      id: String(m._id),
      content: m.content,
      createdAt: m.createdAt,
    })),
  });
});

/** DELETE /api/memories — clear all (must be before /:id) */
router.delete("/", async (_req, res) => {
  const count = await clearAllMemories();
  res.json({ ok: true, deleted: count });
});

/** DELETE /api/memories/:id */
router.delete("/:id", async (req, res) => {
  const ok = await deleteMemoryById(req.params.id);
  if (!ok) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true });
});

export default router;