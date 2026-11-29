import { Router } from "express";
import { randomUUID } from "node:crypto";
import { config } from "../config.js";
import { chatWithTools } from "../services/ollama.js";
import { getMemoriesForPrompt } from "../services/memory.js";
import { extractAndStoreMemories } from "../services/memoryExtract.js";
import { getMessages, saveMessage } from "../services/mongo.js";
import { describeImage } from "../services/vision.js";
import { assertFetchableUrl, fetchPageContent, formatPageBlock } from "../services/webpage.js";

const router = Router();

const MAX_IMAGES = 3;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_PAGE_URLS = 2;

function validateImages(images) {
  if (!Array.isArray(images)) return [];
  return images.slice(0, MAX_IMAGES).filter((img) => typeof img === "string" && img.length > 0);
}

function validatePageUrls(urls) {
  if (!Array.isArray(urls)) return [];
  const out = [];
  for (const raw of urls.slice(0, MAX_PAGE_URLS)) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    try {
      assertFetchableUrl(raw.trim());
      out.push(raw.trim());
    } catch {
      /* skip invalid */
    }
  }
  return out;
}

/**
 * POST /api/chat — SSE stream
 * Body: { sessionId?, message, channel?, images?: string[], pageUrls?: string[] }
 */
router.post("/", async (req, res) => {
  const message = (req.body?.message ?? "").trim();
  const images = validateImages(req.body?.images);
  const pageUrls = validatePageUrls(req.body?.pageUrls);

  if (!message && images.length === 0 && pageUrls.length === 0) {
    return res.status(400).json({ error: "message, images, or pageUrls required" });
  }

  for (const img of images) {
    const size = Buffer.byteLength(img, "base64");
    if (size > MAX_IMAGE_BYTES) {
      return res.status(400).json({ error: "Each image must be under 4MB" });
    }
  }

  const rawChannel = req.body.channel ?? "text";
  const channel = rawChannel === "voice" ? "voice" : "text";
  const learningMode = req.body.learningMode === true;

  const sessionId = req.body.sessionId || randomUUID();

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const send = (event, data) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  send("session", { sessionId });

  try {
    let userContent =
      message ||
      (images.length
        ? "What do you see in the attached image(s)?"
        : "Summarize and explain the attached page(s).");

    const contextParts = [];

    if (images.length > 0) {
      send("status", { phase: "vision" });
      for (let i = 0; i < images.length; i++) {
        try {
          const caption = await describeImage(images[i], message);
          contextParts.push(`[Attached image ${i + 1}]: ${caption}`);
        } catch (err) {
          contextParts.push(
            `[Attached image ${i + 1}]: (Vision failed: ${err.message})`
          );
        }
      }
    }

    if (pageUrls.length > 0) {
      send("status", { phase: "page" });
      for (let i = 0; i < pageUrls.length; i++) {
        try {
          const page = await fetchPageContent(pageUrls[i]);
          contextParts.push(formatPageBlock(page));
        } catch (err) {
          contextParts.push(
            `[Web page ${pageUrls[i]}]: (Could not load: ${err.message})`
          );
        }
      }
    }

    if (contextParts.length > 0) {
      userContent = `Teke's message: ${userContent}\n\n${contextParts.join("\n\n")}`;
    }

    const past = await getMessages(sessionId);
    let history = past
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role, content: m.content }));
    if (history.length > config.chatHistoryMax) {
      history = history.slice(-config.chatHistoryMax);
    }
    history.push({ role: "user", content: userContent });
    await saveMessage(sessionId, "user", userContent);

    const toolLabel = (name, args) => {
      if (name === "write_file" && args.path) return `Writing ${args.path}…`;
      if (name === "read_file" && args.path) return `Reading ${args.path}…`;
      if (name === "list_files") return `Listing workspace…`;
      if (name === "create_folder" && args.path) return `Creating folder ${args.path}…`;
      if (name === "run_command" && args.command) {
        const short = String(args.command).slice(0, 60);
        return `Running: ${short}${args.command.length > 60 ? "…" : ""}`;
      }
      if (name === "create_audio") return "Creating audio file…";
      if (name === "create_image") return "Generating image…";
      if (name === "remember_fact") return "Saving memory…";
      if (name === "forget_fact") return "Updating memories…";
      if (name === "web_search") return "Searching the web…";
      if (name === "fetch_page") return "Fetching page…";
      return `Running ${name}…`;
    };

    const memories = learningMode ? await getMemoriesForPrompt(true) : [];

    const assistantText = await chatWithTools(
      history,
      (token) => {
        send("token", { token });
      },
      {
        channel,
        learningMode,
        memories,
        sessionId,
        onToolEvent: ({ name, phase, args }) => {
          if (phase === "start") {
            send("tool", { name, phase, label: toolLabel(name, args ?? {}) });
          }
        },
      }
    );

    await saveMessage(sessionId, "assistant", assistantText);
    send("done", { text: assistantText });

    if (learningMode) {
      setImmediate(() => {
        extractAndStoreMemories(userContent, assistantText, {
          learningMode,
          sessionId,
        }).catch((err) => console.error("Memory extract:", err));
      });
    }
  } catch (err) {
    console.error("Chat error:", err);
    send("error", { message: err.message });
  } finally {
    res.end();
  }
});

/** GET /api/chat/history/:sessionId */
router.get("/history/:sessionId", async (req, res) => {
  const messages = await getMessages(req.params.sessionId);
  res.json({ messages });
});

export default router;