import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { KOKORO_VOICES_FALLBACK } from "../data/kokoroVoicesFallback.js";

export const THEME_KEY = "jarvis-theme";
export const KOKORO_VOICE_KEY = "jarvis-kokoro-voice";
export const LEARNING_MODE_KEY = "jarvis-learning-mode";

const DEFAULT_VOICE = "af_heart";

const UserPreferencesContext = createContext(null);

function readTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* storage unavailable */
  }
  return "dark";
}

function readLearningMode() {
  try {
    return localStorage.getItem(LEARNING_MODE_KEY) === "true";
  } catch {
    return false;
  }
}

function readVoice(fallback = DEFAULT_VOICE) {
  try {
    const stored = localStorage.getItem(KOKORO_VOICE_KEY);
    if (stored) return stored;
  } catch {
    /* ignore */
  }
  return fallback;
}

/** Provider for theme + Kokoro voice (localStorage). */
export function UserPreferencesProvider({ children }) {
  const [theme, setThemeState] = useState(readTheme);
  const [kokoroVoice, setKokoroVoiceState] = useState(() => readVoice());
  const [voicesCatalog, setVoicesCatalog] = useState(KOKORO_VOICES_FALLBACK);
  const [learningMode, setLearningModeState] = useState(readLearningMode);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(KOKORO_VOICE_KEY, kokoroVoice);
    } catch {
      /* ignore */
    }
  }, [kokoroVoice]);

  useEffect(() => {
    try {
      localStorage.setItem(LEARNING_MODE_KEY, learningMode ? "true" : "false");
    } catch {
      /* ignore */
    }
  }, [learningMode]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/voices")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.voices?.length) return;
        setVoicesCatalog(data.voices);
        const ids = new Set(data.voices.map((v) => v.id));
        const serverDefault = data.default;
        setKokoroVoiceState((current) => {
          if (ids.has(current)) return current;
          if (serverDefault && ids.has(serverDefault)) return serverDefault;
          return data.voices[0].id;
        });
      })
      .catch(() => {
        setVoicesCatalog(KOKORO_VOICES_FALLBACK);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setTheme = useCallback((next) => {
    setThemeState((t) => (typeof next === "function" ? next(t) : next));
  }, []);

  const setKokoroVoice = useCallback((id) => {
    setKokoroVoiceState(id);
  }, []);

  const setLearningMode = useCallback((next) => {
    setLearningModeState((v) =>
      typeof next === "function" ? next(v) : Boolean(next)
    );
  }, []);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      kokoroVoice,
      setKokoroVoice,
      voicesCatalog,
      learningMode,
      setLearningMode,
    }),
    [
      theme,
      setTheme,
      kokoroVoice,
      setKokoroVoice,
      voicesCatalog,
      learningMode,
      setLearningMode,
    ]
  );

  return (
    <UserPreferencesContext.Provider value={value}>
      {children}
    </UserPreferencesContext.Provider>
  );
}

export function useUserPreferences() {
  const ctx = useContext(UserPreferencesContext);
  if (!ctx) {
    throw new Error("useUserPreferences must be used within UserPreferencesProvider");
  }
  return ctx;
}