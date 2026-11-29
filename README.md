# node_ai_voice_assistance

Local voice + **text chat** assistant: **React (MVVM)** UI, **Ollama** `qwen2.5:3b`, **Kokoro** TTS (voice), **MongoDB** conversation history. The assistant identity is **JARVIS**, personalized for Teke Nganji — edit [`server/prompts/jarvis-core.js`](server/prompts/jarvis-core.js) to change persona, limits, and owner context. Voice uses short replies; text allows longer answers when needed.

## Features

- **Chat** — type, dictate, attach images, markdown replies, **Kokoro TTS** read-aloud. JARVIS can **create files** (HTML, SRS, JSON, etc.) in `workspace/`, **run sandboxed shell commands** there, and **save WAV audio** via tools.
- **Voice** — live call with Chrome speech recognition + TTS.
- **History** — sidebar lists past chats (MongoDB); text and voice share one **session**.
- **UI** — Cortex-inspired layout (sidebar + main). **Settings** (gear icon): light/dark theme, **Kokoro voice**, and **Learning mode** (off by default).
- **Image generation** — JARVIS can call `create_image` (local Ollama image model, optional OpenAI fallback).
- **Learning mode** — when enabled in Settings, injects saved memories into the prompt and stores durable facts in MongoDB; fully inactive when off.

## Prerequisites

1. **Ollama** — `ollama serve`, `ollama pull qwen2.5:3b`, `ollama pull moondream` (vision on uploads), and for **generating** images e.g. `ollama pull x/flux2-klein:4b` (see `OLLAMA_IMAGE_MODEL`)
2. **MongoDB** — local `mongodb://127.0.0.1:27017` (required for sidebar history)
3. **Chrome** — recommended for voice tab and chat composer dictation
4. **Node.js** 20+

## Environment (optional)

| Variable | Default |
|----------|---------|
| `PORT` | `3001` |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | `qwen2.5:3b` |
| `OLLAMA_VISION_MODEL` | `moondream` |
| `ALLOW_LOCAL_PAGE_FETCH` | `true` (set `false` to block localhost URLs) |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/node_ai_voice` |
| `ASSISTANT_RUN_COMMANDS` | `true` (set `false` to disable `run_command` in chat) |
| `COMMAND_TIMEOUT_MS` | `60000` |
| `KOKORO_VOICE` | `af_heart` (server default TTS voice) |
| `OLLAMA_IMAGE_MODEL` | `x/flux2-klein:4b` |
| `IMAGE_PROVIDER` | `auto` (`ollama`, `openai`, or `auto` = Ollama then OpenAI if `OPENAI_API_KEY` set) |
| `IMAGE_WIDTH` / `IMAGE_HEIGHT` | `1024` |
| `MEMORY_MAX_STORED` | `200` |
| `MEMORY_PROMPT_MAX` | `40` |
| `CHAT_HISTORY_MAX` | `24` (recent turns sent to Ollama) |
| `OLLAMA_NUM_PREDICT` / `OLLAMA_NUM_CTX` | `512` / `4096` |
| `KOKORO_SPEECH_SPEED` | `1.12` (slightly faster read-aloud) |

## Assistant workspace

JARVIS can use Ollama **tool calling** to:

| Tool | Purpose |
|------|---------|
| `write_file` | Create/overwrite text files under [`workspace/`](workspace/) (HTML, `.srs`, code, notes). Subfolders are created automatically. |
| `create_folder` | Empty directories inside `workspace/` |
| `read_file` / `list_files` | Inspect workspace contents |
| `run_command` | One shell command with **cwd = `workspace/`** (e.g. `ls -la`). Blocked if `ASSISTANT_RUN_COMMANDS=false`. |
| `create_audio` | Kokoro WAV in `audio/`, link `/api/audio/...` |
| `create_image` | PNG under `workspace/images/`, link `/api/files/images/...` (Ollama image model) |
| `web_search` / `fetch_page` | Live web (when online) |
| `remember_fact` / `forget_fact` | Only when **Learning mode** is on (Settings) |

Files are served at `http://127.0.0.1:3001/api/files/...` (proxied via Vite in dev). Ask in chat, e.g. “Create `demo/hello.html`” or “Run `ls` in the workspace.”

Small models (`qwen2.5:3b`) sometimes skip tools — use a stronger tool-capable `OLLAMA_MODEL` if files/commands are not executed.

Chat images: up to **3** attachments (JPEG/PNG/WebP, **4MB** each), captioned server-side via the vision model then answered by `OLLAMA_MODEL`. History stores caption text only (no image binaries).

**Web pages:** In chat, use the **link** icon to attach up to **2** URLs (or the **globe** icon to analyze the page you're on). The server fetches readable HTML text and JARVIS answers from that content. Local URLs (`http://localhost:5173`, etc.) work when `ALLOW_LOCAL_PAGE_FETCH` is not `false`. The model can also request `fetch_page` for another URL during the reply.

**Learning mode:** Toggle in Settings. **Off** — no personal memories saved or injected. **On** — memories appear in the system prompt, post-turn extraction may add facts, and JARVIS may use `remember_fact` / `forget_fact`. Review or delete memories in Settings. Preference is stored in your browser (`localStorage`) and sent with each chat request.

**Generate images:** Ask e.g. “Create an image of …”. Requires an Ollama **image** model (`ollama pull x/flux2-klein:4b`). Set `OPENAI_API_KEY` for cloud fallback when `IMAGE_PROVIDER=auto`.

**Speed:** Chat uses pipelined TTS (next sentence synthesizes while the current plays). Voice calls start speaking at the **first complete sentence** while the model still streams. Memory extraction runs **after** `done` so it does not block the reply. Tune `CHAT_HISTORY_MAX`, `OLLAMA_NUM_PREDICT`, and `KOKORO_SPEECH_SPEED` in `.env`.

## Install & run

```bash
npm install
npm run dev
```

- API: [http://127.0.0.1:3001](http://127.0.0.1:3001)
- UI: [http://127.0.0.1:5173](http://127.0.0.1:5173)

Use **+ New chat**, pick a session in the sidebar, or switch **Chat** / **Voice**. Voice turns are stored in the same session and appear in text history after reload or when switching back to Chat.

## Project layout (MVVM)

| Layer | Path |
|-------|------|
| **View** | `client/src/views/`, `client/src/components/` |
| **ViewModel** | `useAppSession`, `useTextChatViewModel`, `useVoiceCallViewModel` |
| **Model** | `client/src/models/` |
| **Server** | `server/` — `/api/chat`, `/api/sessions`, `/api/tts`, `/api/memories` |
| **Speech** | `src/speech/engine.js` |

## CLI TTS

```bash
node tts.js
```