import { config } from "../config.js";
import { buildSystemPrompt } from "../prompts/build-system-prompt.js";
import { friendlyOllamaError } from "../utils/ollamaErrors.js";
import { createAudioFile } from "./audio.js";
import { createGeneratedImageFile } from "./imageGenerate.js";
import {
  createWorkspaceFolder,
  listWorkspaceFiles,
  readWorkspaceFile,
  writeWorkspaceFile,
} from "./files.js";
import { formatCommandResult, runWorkspaceCommand } from "./shell.js";
import { isOnline, webSearch } from "./search.js";
import { fetchPageContent, formatPageBlock } from "./webpage.js";

const MAX_TOOL_ROUNDS = 5;
const MAX_TOOL_RESULT_CHARS = 12_000;

export const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "web_search",
      description:
        "Search the live web for current facts, news, prices, or recent information.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search query" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "fetch_page",
      description:
        "Fetch and extract the readable text of a specific public web page URL.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "Full http(s) URL" },
        },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "read_file",
      description:
        "Read a UTF-8 text file from the assistant workspace. Paths are relative, e.g. notes/todo.md.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Workspace-relative file path" },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description:
        "Create or overwrite a UTF-8 text file in the assistant workspace. Parent folders are created automatically. Use for notes, drafts, code samples, reports, and lists.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Workspace-relative path, e.g. notes/ideas.md",
          },
          content: {
            type: "string",
            description: "Complete file content. Use \\n for newlines.",
          },
        },
        required: ["path", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_files",
      description:
        "List files and folders inside the assistant workspace to see what exists.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Workspace-relative folder path; defaults to the root",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_folder",
      description:
        "Create an empty folder (and parents) inside the assistant workspace, e.g. pages or exports.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Workspace-relative folder path, e.g. pages",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_command",
      description:
        "Run one shell command with cwd locked to the assistant workspace folder. Use for ls, wc, ffmpeg, python scripts on workspace files. Cannot run outside workspace.",
      parameters: {
        type: "object",
        properties: {
          command: {
            type: "string",
            description: "Single shell command to run inside workspace/",
          },
        },
        required: ["command"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_audio",
      description:
        "Synthesize speech with the local Kokoro voice and save it as a WAV audio file. Use when Teke asks for an audio file, voice note, narration, or spoken version of text.",
      parameters: {
        type: "object",
        properties: {
          text: {
            type: "string",
            description: "Exact words to speak (max 3000 characters)",
          },
          title: {
            type: "string",
            description: "Optional short file title, e.g. welcome-message",
          },
        },
        required: ["text"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_image",
      description:
        "Generate a PNG image from a text prompt using the local Ollama image model (or cloud fallback if configured). Saves under workspace/images/. Use when Teke asks for a picture, illustration, diagram art, or visual.",
      parameters: {
        type: "object",
        properties: {
          prompt: {
            type: "string",
            description: "Detailed image description (style, subject, colors)",
          },
          filename: {
            type: "string",
            description: "Optional slug for the file name, e.g. sunset-logo",
          },
        },
        required: ["prompt"],
      },
    },
  },
];

export const LEARNING_TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "remember_fact",
      description:
        "Save a durable fact about Teke for future sessions (only when learning mode is on). Use for preferences, projects, names, or standing instructions Teke wants remembered.",
      parameters: {
        type: "object",
        properties: {
          fact: { type: "string", description: "Short factual sentence" },
        },
        required: ["fact"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "forget_fact",
      description:
        "Remove stored memories matching a substring query when Teke asks to forget something.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Substring to match memory content" },
        },
        required: ["query"],
      },
    },
  },
];

export function getToolsForChat({ learningMode = false } = {}) {
  if (learningMode) {
    return [...TOOL_DEFINITIONS, ...LEARNING_TOOL_DEFINITIONS];
  }
  return TOOL_DEFINITIONS;
}

/** Extract a legacy JSON-line tool request from model output. */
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

function limitText(text, max = MAX_TOOL_RESULT_CHARS) {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n…[truncated ${text.length - max} characters]`;
}

function unwrapArgument(value) {
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    typeof value.value === "string"
  ) {
    return value.value;
  }
  return value;
}

function normalizeArguments(args) {
  let parsed = args;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      parsed = {};
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};

  return Object.fromEntries(
    Object.entries(parsed).map(([key, value]) => [key, unwrapArgument(value)])
  );
}

function followUpInstruction(channel) {
  if (channel === "voice") {
    return "Now answer Teke briefly in 1–3 short spoken sentences, mentioning the result naturally.";
  }
  return "Now continue and answer Teke. Mention created file paths and links clearly.";
}

async function runTool(
  name,
  args = {},
  { onToolEvent, learningMode = false, sessionId = null } = {}
) {
  onToolEvent?.({ name, phase: "start", args });
  let result;
  try {
    result = await runToolImpl(name, args, { learningMode, sessionId });
  } finally {
    onToolEvent?.({ name, phase: "done", args });
  }
  return result;
}

async function runToolImpl(name, args = {}, ctx = {}) {
  switch (name) {
    case "web_search": {
      if (!(await isOnline())) {
        return "Offline; answer from general knowledge only.";
      }
      try {
        return limitText(await webSearch(String(args.query ?? "")));
      } catch (err) {
        return `Search failed: ${err.message}`;
      }
    }

    case "fetch_page": {
      try {
        const page = await fetchPageContent(String(args.url ?? ""));
        return limitText(formatPageBlock(page));
      } catch (err) {
        return `Could not load page: ${err.message}`;
      }
    }

    case "read_file": {
      try {
        const file = await readWorkspaceFile(String(args.path ?? ""));
        const note = file.truncated ? "\n[truncated at 200KB]" : "";
        return limitText(
          `[workspace/${file.path}] ${file.bytes} bytes\n${file.content}${note}`
        );
      } catch (err) {
        return `Could not read file: ${err.message}`;
      }
    }

    case "write_file": {
      try {
        const file = await writeWorkspaceFile(
          String(args.path ?? ""),
          args.content == null ? "" : String(args.content)
        );
        return `Wrote workspace/${file.path} (${file.bytes} bytes). Public link: ${file.url}`;
      } catch (err) {
        return `Could not write file: ${err.message}`;
      }
    }

    case "create_folder": {
      try {
        const folder = await createWorkspaceFolder(String(args.path ?? ""));
        return `Created folder workspace/${folder.path}/`;
      } catch (err) {
        return `Could not create folder: ${err.message}`;
      }
    }

    case "run_command": {
      try {
        const command = String(args.command ?? "");
        const run = await runWorkspaceCommand(command);
        return formatCommandResult(run, command);
      } catch (err) {
        return `Could not run command: ${err.message}`;
      }
    }

    case "list_files": {
      try {
        const listing = await listWorkspaceFiles(String(args.path ?? "."));
        const rows = listing.entries.map((entry) =>
          entry.type === "directory"
            ? `dir  ${entry.path}/`
            : `file ${entry.path}${entry.size == null ? "" : ` (${entry.size} bytes)`}`
        );
        return `[workspace/${listing.path}]\n${rows.join("\n") || "(empty)"}`;
      } catch (err) {
        return `Could not list files: ${err.message}`;
      }
    }

    case "create_audio": {
      try {
        const audio = await createAudioFile(args.text, args.title);
        return `Created ${audio.path} (${Math.round(audio.bytes / 1024)} KB). Link: ${audio.url}`;
      } catch (err) {
        return `Could not create audio: ${err.message}`;
      }
    }

    case "create_image": {
      try {
        const img = await createGeneratedImageFile(
          args.prompt,
          args.filename
        );
        return `Created workspace/${img.path} (${Math.round(img.bytes / 1024)} KB). Link: ${img.url}\nInclude in reply: ${img.markdown}`;
      } catch (err) {
        return `Could not create image: ${err.message}`;
      }
    }

    case "remember_fact": {
      const { addMemory, isLearningAllowed } = await import("./memory.js");
      if (!isLearningAllowed(ctx.learningMode)) {
        return "Learning mode is off; nothing was saved.";
      }
      try {
        const row = await addMemory(String(args.fact ?? ""), {
          sourceSessionId: ctx.sessionId,
        });
        return row?.duplicate
          ? "Already remembered."
          : row
            ? `Remembered: ${row.content}`
            : "Nothing saved (empty or duplicate).";
      } catch (err) {
        return `Could not remember: ${err.message}`;
      }
    }

    case "forget_fact": {
      const { forgetMemoriesByQuery, isLearningAllowed } = await import(
        "./memory.js"
      );
      if (!isLearningAllowed(ctx.learningMode)) {
        return "Learning mode is off.";
      }
      try {
        const n = await forgetMemoriesByQuery(String(args.query ?? ""));
        return n > 0 ? `Removed ${n} memor${n === 1 ? "y" : "ies"}.` : "No matching memories.";
      } catch (err) {
        return `Could not forget: ${err.message}`;
      }
    }

    default:
      return `Unknown tool "${name}".`;
  }
}

function handleOllamaLine(line, state, onToken) {
  if (!line.trim()) return;
  const json = JSON.parse(line);
  if (json.error) throw new Error(json.error);

  const msg = json.message ?? {};
  const token = msg.content ?? "";
  if (token) {
    state.text += token;
    onToken(token);
  }
  if (Array.isArray(msg.tool_calls) && msg.tool_calls.length) {
    state.toolCalls.push(...msg.tool_calls);
  }
}

/** Stream one Ollama turn, collecting native tool calls. */
async function requestChat(
  messages,
  onToken,
  { channel = "text", tools = [], systemContent } = {}
) {
  const system =
    systemContent ?? buildSystemPrompt(channel, { learningMode: false, memories: [] });
  const payload = {
    model: config.ollamaModel,
    messages: [{ role: "system", content: system }, ...messages],
    stream: true,
    options: {
      num_predict:
        channel === "voice"
          ? Math.min(280, config.ollamaNumPredict)
          : config.ollamaNumPredict,
      num_ctx: config.ollamaNumCtx,
    },
  };
  if (tools.length > 0) payload.tools = tools;

  let res;
  try {
    res = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    throw new Error(friendlyOllamaError(err));
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Ollama error ${res.status}: ${errText}`);
  }

  const state = { text: "", toolCalls: [] };
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) handleOllamaLine(line, state, onToken);
  }
  if (buffer.trim()) handleOllamaLine(buffer, state, onToken);

  return state;
}

/** Stream chat tokens (no tools). Returns the full assistant text. */
export async function streamChat(messages, onToken, { channel = "text" } = {}) {
  const { text } = await requestChat(messages, onToken, { channel });
  return text;
}

/**
 * Run chat with tool use: web search/fetch, workspace files, and audio creation.
 */
export async function chatWithTools(
  history,
  onToken,
  {
    channel = "text",
    onToolEvent,
    learningMode = false,
    memories = [],
    sessionId = null,
  } = {}
) {
  const systemContent = buildSystemPrompt(channel, { learningMode, memories });
  const tools = getToolsForChat({ learningMode });
  const transcript = [...history];
  let assistantText = "";

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const { text, toolCalls } = await requestChat(transcript, onToken, {
      channel,
      tools,
      systemContent,
    });
    assistantText = text;

    if (round === MAX_TOOL_ROUNDS) break;

    if (toolCalls.length > 0) {
      transcript.push({ role: "assistant", content: text, tool_calls: toolCalls });
      for (const call of toolCalls) {
        const name = call.function?.name ?? "unknown";
        const args = normalizeArguments(call.function?.arguments);
        const result = await runTool(name, args, {
          onToolEvent,
          learningMode,
          sessionId,
        });
        transcript.push({ role: "tool", content: result, tool_name: name });
      }
      if (text.trim()) onToken("\n");
      continue;
    }

    const legacy = parseToolCall(text);
    if (!legacy) break;

    const result = await runTool(legacy.tool, legacy, {
      onToolEvent,
      learningMode,
      sessionId,
    });
    const cleaned = stripToolMarkers(text);
    transcript.push({ role: "assistant", content: cleaned });
    transcript.push({
      role: "user",
      content: `[${legacy.tool} result]: ${result}. ${followUpInstruction(channel)}`,
    });
    assistantText = cleaned;
    onToken("\n");
  }

  return stripToolMarkers(assistantText).trim() || assistantText;
}