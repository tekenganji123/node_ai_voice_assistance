import { Menu, MessageSquare, Mic } from "lucide-react";
import { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar.jsx";
import { useAppSession } from "../viewmodels/useAppSession.js";
import { useTextChatViewModel } from "../viewmodels/useTextChatViewModel.js";
import ChatPanel from "./ChatPanel.jsx";
import VoicePanel from "./VoicePanel.jsx";

/** Cortex-style layout: sidebar + main (Chat | Voice). */
export default function AppShell() {
  const [mode, setMode] = useState("chat");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const {
    sessionId,
    setSessionId,
    sessions,
    loading,
    newChat,
    selectSession,
    refreshSessions,
  } = useAppSession();

  const textChat = useTextChatViewModel({
    sessionId,
    setSessionId,
    refreshSessions,
  });

  const handleNewChat = async () => {
    await newChat();
    setMode("chat");
    setSidebarOpen(false);
  };

  const handleTurnComplete = async () => {
    await refreshSessions();
    await textChat.reloadHistory();
  };

  useEffect(() => {
    if (mode === "chat" && sessionId) {
      textChat.reloadHistory();
    }
  }, [mode]);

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
        onSelect={selectSession}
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
              onClick={() => setMode("chat")}
            >
              <MessageSquare size={16} />
              Chat
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "voice"}
              className={mode === "voice" ? "modeBtn modeBtnActive" : "modeBtn"}
              onClick={() => setMode("voice")}
            >
              <Mic size={16} />
              Voice
            </button>
          </div>
        </header>

        {mode === "chat" ? (
          <ChatPanel
            messages={textChat.messages}
            loadingHistory={textChat.loadingHistory || loading}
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
            setSessionId={setSessionId}
            onTurnComplete={handleTurnComplete}
          />
        )}
      </main>
    </div>
  );
}