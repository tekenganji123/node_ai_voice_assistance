# node_ai_voice_assistance

Local voice + **text chat** assistant: **React (MVVM)** UI, **Ollama** `qwen2.5:3b`, **Kokoro** TTS (voice), **MongoDB** conversation history. The assistant identity is **JARVIS**, personalized for Teke Nganji — edit [`server/prompts/jarvis-core.js`](server/prompts/jarvis-core.js) to change persona, limits, and owner context. Voice uses short replies; text allows longer answers when needed.

## Features

- **Chat** — type, **dictate** (real-time transcription into the box), **attach images** (vision → JARVIS answer), markdown replies, **Kokoro TTS** read-aloud.
- **Voice** — live call with Chrome speech recognition + TTS.
- **History** — sidebar lists past chats (MongoDB); text and voice share one **session**.
- **UI** — Cortex-inspired layout (sidebar + main), colors: white / black / red.

## Prerequisites

1. **Ollama** — `ollama serve`, `ollama pull qwen2.5:3b`, and for **chat images** `ollama pull moondream` (lightweight; or set `OLLAMA_VISION_MODEL=llava` for higher quality on larger machines)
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

Chat images: up to **3** attachments (JPEG/PNG/WebP, **4MB** each), captioned server-side via the vision model then answered by `OLLAMA_MODEL`. History stores caption text only (no image binaries).

**Web pages:** In chat, use the **link** icon to attach up to **2** URLs (or the **globe** icon to analyze the page you're on). The server fetches readable HTML text and JARVIS answers from that content. Local URLs (`http://localhost:5173`, etc.) work when `ALLOW_LOCAL_PAGE_FETCH` is not `false`. The model can also request `fetch_page` for another URL during the reply.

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
| **Server** | `server/` — `/api/chat`, `/api/sessions`, `/api/tts` |
| **Speech** | `src/speech/engine.js` |

## CLI TTS

```bash
node tts.js
```