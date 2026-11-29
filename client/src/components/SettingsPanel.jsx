import { Brain, Loader2, Mic2, Trash2, Volume2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { playAudioUrl } from "../models/TtsApiClient.js";
import { useUserPreferences } from "../viewmodels/useUserPreferences.jsx";
import VoicePicker from "./VoicePicker.jsx";

const PREVIEW_TEXT = "Good day. I am JARVIS, ready to assist you.";

/** Personal preferences: theme + Kokoro voice. */
export default function SettingsPanel({ open, onClose }) {
  const {
    theme,
    setTheme,
    kokoroVoice,
    setKokoroVoice,
    voicesCatalog,
    learningMode,
    setLearningMode,
  } = useUserPreferences();
  const [previewing, setPreviewing] = useState(false);
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const [memories, setMemories] = useState([]);
  const [memoriesLoading, setMemoriesLoading] = useState(false);
  const previewAudioRef = useRef(new Audio());
  const panelRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !voiceMenuOpen) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, voiceMenuOpen]);

  const loadMemories = useCallback(async () => {
    setMemoriesLoading(true);
    try {
      const res = await fetch("/api/memories");
      if (!res.ok) return;
      const data = await res.json();
      setMemories(data.memories ?? []);
    } catch {
      /* ignore */
    } finally {
      setMemoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open || !learningMode) {
      setMemories([]);
      return;
    }
    loadMemories();
  }, [open, learningMode, loadMemories]);

  const deleteMemory = async (id) => {
    await fetch(`/api/memories/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    setMemories((rows) => rows.filter((m) => m.id !== id));
  };

  const clearMemories = async () => {
    await fetch("/api/memories", { method: "DELETE" });
    setMemories([]);
  };

  if (!open) return null;

  const selected = voicesCatalog.find((v) => v.id === kokoroVoice);

  const previewVoice = async () => {
    if (previewing) return;
    setPreviewing(true);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: PREVIEW_TEXT, voice: kokoroVoice }),
      });
      if (!res.ok) throw new Error("Preview failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const el = previewAudioRef.current;
      try {
        await playAudioUrl(url, el);
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      /* ignore preview errors */
    } finally {
      setPreviewing(false);
    }
  };

  return (
    <>
      <div
        className="settingsBackdrop fadeIn"
        role="presentation"
        onClick={onClose}
      />
      <aside
        ref={panelRef}
        className="settingsPanel fadeIn"
        role="dialog"
        aria-labelledby="settingsTitle"
        aria-modal="true"
      >
        <header className="settingsHeader">
          <h2 id="settingsTitle" className="settingsTitle">
            Settings
          </h2>
          <button
            type="button"
            className="settingsCloseBtn"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={20} />
          </button>
        </header>

        <div className="settingsBody">
          <div className="settingsRow">
            <label className="settingsLabel" htmlFor="theme-select">
              Appearance
            </label>
            <select
              id="theme-select"
              className="settingsSelect"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </div>

          <section className="settingsVoiceSection" aria-labelledby="voice-picker-label">
            <header className="settingsVoiceHead">
              <div className="settingsVoiceHeadText">
                <Mic2 size={18} className="settingsVoiceIcon" aria-hidden />
                <div>
                  <h3 className="settingsLabel" id="voice-picker-label">
                    JARVIS voice
                  </h3>
                  <p className="settingsVoiceCaption">
                    Chat read-aloud &amp; voice calls
                  </p>
                </div>
              </div>
              <span className="settingsVoiceBadge">{voicesCatalog.length}</span>
            </header>
            <p className="settingsVoiceHint">
              Kokoro catalog — search by name, id, US/UK, or quality grade.
            </p>
            <div className="settingsVoiceControls">
              <VoicePicker
                id="voice-picker"
                voices={voicesCatalog}
                value={kokoroVoice}
                onChange={setKokoroVoice}
                onOpenChange={setVoiceMenuOpen}
              />
              <button
                type="button"
                className="settingsPreviewBtn"
                onClick={previewVoice}
                disabled={previewing || !selected}
                title={
                  selected
                    ? `Preview ${selected.label}`
                    : "Select a voice to preview"
                }
              >
                {previewing ? (
                  <Loader2 size={18} className="spinIcon" aria-hidden />
                ) : (
                  <Volume2 size={18} aria-hidden />
                )}
                <span className="settingsPreviewLabel">Preview</span>
              </button>
            </div>
          </section>

          <section className="settingsLearningSection" aria-labelledby="learning-title">
            <header className="settingsLearningHead">
              <p className="settingsLabel" id="learning-title">
                <Brain size={18} className="settingsLearningIcon" aria-hidden />
                Learning mode
              </p>
              <label className="settingsToggle">
                <input
                  type="checkbox"
                  className="settingsToggleInput"
                  checked={learningMode}
                  onChange={(e) => setLearningMode(e.target.checked)}
                />
                <span className="settingsToggleTrack" aria-hidden />
              </label>
            </header>
            <p className="settingsLearningHint">
              When off, JARVIS does not save or use personal memories. When on,
              durable facts can be remembered across chats (review below).
            </p>
            {learningMode && (
              <div className="settingsMemoryPanel">
                <div className="settingsMemoryToolbar">
                  <span className="settingsMemoryCount">
                    {memoriesLoading ? "Loading…" : `${memories.length} saved`}
                  </span>
                  {memories.length > 0 && (
                    <button
                      type="button"
                      className="settingsMemoryClearBtn"
                      onClick={clearMemories}
                    >
                      Clear all
                    </button>
                  )}
                </div>
                <ul className="settingsMemoryList">
                  {memories.map((m) => (
                    <li key={m.id} className="settingsMemoryItem">
                      <p className="settingsMemoryText">{m.content}</p>
                      <time
                        className="settingsMemoryTime"
                        dateTime={m.createdAt}
                      >
                        {new Date(m.createdAt).toLocaleDateString()}
                      </time>
                      <button
                        type="button"
                        className="settingsMemoryDelete"
                        aria-label="Delete memory"
                        onClick={() => deleteMemory(m.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                  {!memoriesLoading && memories.length === 0 && (
                    <li className="settingsMemoryEmpty">
                      No memories yet. Chat with learning on to store facts.
                    </li>
                  )}
                </ul>
              </div>
            )}
          </section>
        </div>
      </aside>
    </>
  );
}