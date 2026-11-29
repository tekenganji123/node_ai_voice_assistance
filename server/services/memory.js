import mongoose from "mongoose";
import { config } from "../config.js";
import { isMongoReady } from "./mongo.js";

const memorySchema = new mongoose.Schema({
  content: { type: String, required: true },
  sourceSessionId: { type: String, default: null },
  active: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});

export const Memory = mongoose.model("Memory", memorySchema);

export function isLearningAllowed(learningMode) {
  return learningMode === true;
}

function normalizeFact(text) {
  return String(text ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 500);
}

export async function listMemories({ limit = 200 } = {}) {
  if (!isMongoReady()) return [];
  return Memory.find({ active: true })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

export async function getMemoriesForPrompt(learningMode) {
  if (!isLearningAllowed(learningMode) || !isMongoReady()) return [];
  const rows = await Memory.find({ active: true })
    .sort({ createdAt: -1 })
    .limit(config.memoryPromptMax)
    .lean();

  const lines = [];
  let chars = 0;
  const maxChars = 4000;
  for (const row of rows) {
    const line = `- ${row.content}`;
    if (chars + line.length > maxChars) break;
    lines.push(line);
    chars += line.length + 1;
  }
  return lines;
}

async function isDuplicate(content) {
  const existing = await Memory.findOne({
    active: true,
    content: { $regex: new RegExp(`^${escapeRegex(content)}$`, "i") },
  }).lean();
  return Boolean(existing);
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function addMemory(fact, { sourceSessionId } = {}) {
  if (!isMongoReady()) return null;
  const content = normalizeFact(fact);
  if (!content || content.length < 4) return null;
  if (await isDuplicate(content)) return { content, duplicate: true };

  const count = await Memory.countDocuments({ active: true });
  if (count >= config.memoryMaxStored) {
    const oldest = await Memory.findOne({ active: true })
      .sort({ createdAt: 1 })
      .select({ _id: 1 });
    if (oldest) await Memory.deleteOne({ _id: oldest._id });
  }

  const doc = await Memory.create({
    content,
    sourceSessionId: sourceSessionId ?? null,
  });
  return { id: String(doc._id), content: doc.content };
}

export async function addMemories(facts, { sourceSessionId } = {}) {
  const saved = [];
  for (const fact of facts ?? []) {
    const row = await addMemory(fact, { sourceSessionId });
    if (row && !row.duplicate) saved.push(row);
  }
  return saved;
}

export async function deleteMemoryById(id) {
  if (!isMongoReady()) return false;
  const res = await Memory.deleteOne({ _id: id });
  return res.deletedCount > 0;
}

export async function clearAllMemories() {
  if (!isMongoReady()) return 0;
  const res = await Memory.deleteMany({});
  return res.deletedCount ?? 0;
}

export async function forgetMemoriesByQuery(query) {
  if (!isMongoReady()) return 0;
  const q = String(query ?? "").trim();
  if (!q) return 0;
  const res = await Memory.deleteMany({
    active: true,
    content: { $regex: escapeRegex(q), $options: "i" },
  });
  return res.deletedCount ?? 0;
}