import { Router } from "express";
import { randomUUID } from "node:crypto";
import { createSession, listSessions } from "../services/mongo.js";

const router = Router();

/** GET /api/sessions — sidebar history */
router.get("/", async (_req, res) => {
  const sessions = await listSessions();
  res.json({ sessions });
});

/** POST /api/sessions — new empty chat */
router.post("/", async (_req, res) => {
  const id = randomUUID();
  await createSession(id);
  res.status(201).json({ id });
});

export default router;