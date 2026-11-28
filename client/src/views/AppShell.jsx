import { Menu, MessageSquare, Mic, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Sidebar from "../components/Sidebar.jsx";
import { useAppSession } from "../viewmodels/useAppSession.js";
import { useTextChatViewModel } from "../viewmodels/useTextChatViewModel.js";
import ChatPanel from "./ChatPanel.jsx";
import VoicePanel from "./VoicePanel.jsx";

const THEME_KEY = "jarvis-theme";

function readTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* storage unavailable */
  }
  return "dark";
}

/** Cortex-style layout: sidebar + main (Chat | Voice), session from the URL. */
export default function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { sessionId: routeSessionId } = useParams();
  const sessionId = routeSessionId ?? null;
  const mode = location.pathname.startsWith("/voice") ? "voice" : "chat";

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState(readTheme);
  const { sessions, loading, refreshSessions } = useAppSession();

  const textChat = useTextChatViewModel({
    sessionId,
    onSessionCreated: (id) => navigate(`/chat/${id}`, { replace: true }),
    refreshSessions,
  });
  const reloadMessages = textChat.reloadHistory;
  const sendingRef = useRef(false);
  sendingRef.current = textChat.sending;

  const prevModeRef = useRef(mode);
  useEffect(() => {
    const cameFromVoice = prevModeRef.current === "voice" && mode === "chat";
    prevModeRef.current = mode;
    if (cameFromVoice && sessionId && !sendingRef.current) {
      reloadMessages();
    }
  }, [mode, sessionId, reloadMessages]);

  const switchMode = (next) => {
    if (next === mode) return;
    navigate(sessionId ? `/${next}/${sessionId}` : `/${next}`);
  };

  const handleNewChat = () => {
    navigate("/chat");
    setSidebarOpen(false);
  };

  const handleSelectSession = (id) => {
    navigate(`/${mode}/${id}`);
  };

  const handleTurnComplete = () => refreshSessions();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* storage unavailable */
    }
  }, [theme]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebarOpen]);

  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [sidebarOpen]);

  return (
    <div className={`shell ${sidebarOpen ? "shellSidebarOpen" : ""}`}>
      <button
        type="button"
        className="sidebarBackdrop"
        aria-label="Close menu"
        onClick={() => setSidebarOpen(false)}
        tabIndex={sidebarOpen ? 0 : -1}
      />

      <Sidebar
        sessions={sessions}
        activeId={sessionId}
        onNewChat={handleNewChat}
        onSelect={handleSelectSession}
        loading={loading}
        onClose={() => setSidebarOpen(false)}
        className={sidebarOpen ? "sidebarOpen" : ""}
      />

      <main className="main">
        <header className="mainHeader">
          <button
            type="button"
            className="sidebarMenuBtn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            aria-expanded={sidebarOpen}
          >
            <Menu size={22} />
          </button>

          <div className="modeToggle" role="tablist" aria-label="Chat mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "chat"}
              className={mode === "chat" ? "modeBtn modeBtnActive" : "modeBtn"}
              onClick={() => switchMode("chat")}
            >
              <MessageSquare size={16} />
              Chat
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "voice"}
              className={mode === "voice" ? "modeBtn modeBtnActive" : "modeBtn"}
              onClick={() => switchMode("voice")}
            >
              <Mic size={16} />
              Voice
            </button>
          </div>

          <button
            type="button"
            className="themeToggle"
            onClick={() =>
              setTheme((t) => (t === "dark" ? "light" : "dark"))
            }
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </header>

        {mode === "chat" ? (
          <ChatPanel
            sessionId={sessionId}
            messages={textChat.messages}
            loadingHistory={textChat.loadingHistory}
            sending={textChat.sending}
            error={textChat.error}
            onSendDraft={textChat.sendDraft}
            visionLoading={textChat.visionLoading}
            pageLoading={textChat.pageLoading}
            autoSpeak={textChat.autoSpeak}
            onToggleAutoSpeak={() => textChat.setAutoSpeak((v) => !v)}
            ttsPhase={textChat.ttsPhase}
            onPlayMessage={textChat.playMessage}
            onStopSpeak={textChat.stopSpeaking}
          />
        ) : (
          <VoicePanel
            sessionId={sessionId}
            onSessionCreated={(id) =>
              navigate(`/voice/${id}`, { replace: true })
            }
            onTurnComplete={handleTurnComplete}
          />
        )}
      </main>
    </div>
  );
}