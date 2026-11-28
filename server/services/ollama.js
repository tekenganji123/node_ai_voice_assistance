import { config } from "../config.js";
import { buildSystemPrompt } from "../prompts/build-system-prompt.js";
import { friendlyOllamaError } from "../utils/ollamaErrors.js";
import { isOnline, webSearch } from "./search.js";
import { fetchPageContent, formatPageBlock } from "./webpage.js";

/** Extract tool request from model output (MVP JSON line). */
export function parseToolCall(fullText) {
  const search = fullText.match(
    /\{\s*"tool"\s*:\s*"web_search"\s*,\s*"query"\s*:\s*"([^"]+)"\s*\}/i
  );
  if (search) return { tool: "web_search", query: search[1] };

  const page = fullText.match(
    /\{\s*"tool"\s*:\s*"fetch_page"\s*,\s*"url"\s*:\s*"([^"]+)"\s*\}/i
  );
  if (page) return { tool: "fetch_page", url: page[1] };

  return null;
}

function stripToolMarkers(text) {
  return text
    .replace(/\{\s*"tool"\s*:\s*"web_search"[^}]*\}/gi, "")
    .replace(/\{\s*"tool"\s*:\s*"fetch_page"[^}]*\}/gi, "")
    .trim();
}

async function runTool(toolCall) {
  if (toolCall.tool === "web_search") {
    if (await isOnline()) {
      try {
        return await webSearch(toolCall.query);
      } catch (err) {
        return `Search failed: ${err.message}`;
      }
    }
    return "Offline; answer from general knowledge only.";
  }

  if (toolCall.tool === "fetch_page") {
    try {
      const page = await fetchPageContent(toolCall.url);
      return formatPageBlock(page);
    } catch (err) {
      return `Could not load page: ${err.message}`;
    }
  }

  return "Unknown tool.";
}

function toolResultMessage(toolCall, toolResult, channel) {
  if (toolCall.tool === "web_search") {
    return `[web_search results for "${toolCall.query}"]: ${toolResult}. ${searchFollowUpInstruction(channel)}`;
  }
  return `[fetch_page for "${toolCall.url}"]: ${toolResult}. ${searchFollowUpInstruction(channel)}`;
}

/**
 * Stream chat tokens from Ollama; invokes onToken for each piece.
 * @returns {Promise<string>} full assistant text
 */
export async function streamChat(messages, onToken, { channel = "text" } = {}) {
  const systemPrompt = buildSystemPrompt(channel);

  let res;
  try {
    res = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.ollamaModel,
        messages: [{ role: "system", content: systemPrompt }, ...messages],
        stream: true,
      }),
    });
  } catch (err) {
    throw new Error(friendlyOllamaError(err));
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Ollama error ${res.status}: ${errText}`);
  }

  let full = "";
  const reader = res.body.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    for (const line of chunk.split("\n")) {
      if (!line.trim()) continue;
      try {
        const json = JSON.parse(line);
        const token = json.message?.content ?? "";
        if (token) {
          full += token;
          onToken(token);
        }
      } catch {
        /* ignore partial JSON lines */
      }
    }
  }

  return full;
}

function searchFollowUpInstruction(channel) {
  if (channel === "voice") {
    return "Now answer Teke briefly in 1–3 short spoken sentences.";
  }
  return "Now answer Teke clearly; keep it concise unless the topic needs detail.";
}

/**
 * Run chat with optional one-shot web_search tool round-trip.
 */
export async function chatWithTools(history, onToken, { channel = "text" } = {}) {
  let transcript = [...history];
  let assistantText = await streamChat(transcript, onToken, { channel });

  for (let round = 0; round < 2; round++) {
    const toolCall = parseToolCall(assistantText);
    if (!toolCall) break;

    const toolResult = await runTool(toolCall);
    transcript.push({ role: "assistant", content: assistantText });
    transcript.push({
      role: "user",
      content: toolResultMessage(toolCall, toolResult, channel),
    });

    onToken("\n");
    assistantText = await streamChat(transcript, onToken, { channel });
  }

  const cleaned = stripToolMarkers(assistantText);
  return cleaned || assistantText;
}