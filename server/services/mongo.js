import mongoose from "mongoose";
import { config } from "../config.js";

const sessionSchema = new mongoose.Schema({
  _id: { type: String },
  title: { type: String, default: "New chat" },
  createdAt: { type: Date, default: Date.now },
});

const messageSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, index: true },
  role: { type: String, enum: ["user", "assistant", "tool"], required: true },
  content: { type: String, required: true },
  toolName: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
});

export const Session = mongoose.model("Session", sessionSchema);
export const Message = mongoose.model("Message", messageSchema);

let mongoReady = false;

/** Connect to local MongoDB; app still runs if connection fails. */
export async function connectMongo() {
  try {
    await mongoose.connect(config.mongodbUri);
    mongoReady = true;
    console.log("MongoDB connected");
  } catch (err) {
    mongoReady = false;
    console.warn("MongoDB unavailable:", err.message);
  }
}

export function isMongoReady() {
  return mongoReady;
}

export async function ensureSession(sessionId) {
  if (!mongoReady) return;
  await Session.updateOne(
    { _id: sessionId },
    { $setOnInsert: { title: "New chat", createdAt: new Date() } },
    { upsert: true }
  );
}

function titleFromMessage(content) {
  const t = content.trim().replace(/\s+/g, " ");
  return (t.slice(0, 48) || "New chat").trim();
}

export async function saveMessage(sessionId, role, content, toolName = null) {
  if (!mongoReady) return;
  await ensureSession(sessionId);
  await Message.create({ sessionId, role, content, toolName });

  if (role === "user") {
    await Session.updateOne(
      {
        _id: sessionId,
        $or: [
          { title: "New chat" },
          { title: { $in: [null, ""] } },
          { title: { $exists: false } },
        ],
      },
      { $set: { title: titleFromMessage(content) } }
    );
  }
}

export async function getMessages(sessionId) {
  if (!mongoReady) return [];
  return Message.find({ sessionId })
    .sort({ createdAt: 1 })
    .lean();
}

export async function createSession(sessionId) {
  if (!mongoReady) return sessionId;
  await Session.updateOne(
    { _id: sessionId },
    { $setOnInsert: { title: "New chat", createdAt: new Date() } },
    { upsert: true }
  );
  return sessionId;
}

export async function listSessions() {
  if (!mongoReady) return [];

  const sessions = await Session.find().sort({ createdAt: -1 }).lean();
  const withUpdated = await Promise.all(
    sessions.map(async (s) => {
      const last = await Message.findOne({ sessionId: s._id })
        .sort({ createdAt: -1 })
        .lean();
      return {
        id: s._id,
        title: s.title || "New chat",
        createdAt: s.createdAt,
        updatedAt: last?.createdAt ?? s.createdAt,
      };
    })
  );

  withUpdated.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  return withUpdated;
}