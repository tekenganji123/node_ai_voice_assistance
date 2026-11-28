import { useCallback, useEffect, useRef, useState } from "react";
import { speakAssistantText, stopAudio } from "../models/ChatTtsPlayer.js";
import { streamChat } from "../models/ChatApiClient.js";
import { fetchChatHistory } from "../models/SessionApiClient.js";

function newMessageId() {
  return crypto.randomUUID();
}

/**
 * Text chat + auto TTS on each completed assistant reply.
 */
export function useTextChatViewModel({
  sessionId,
  setSessionId,
  refreshSessions,
}) {
  const [messages, setMessages] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [visionLoading, setVisionLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  /** { messageId, phase: "loading" | "playing" } while TTS runs */
  const [ttsPhase, setTtsPhase] = useState(null);

  const audioRef = useRef(new Audio());
  const ttsAbortRef = useRef(false);
  const speakGenRef = useRef(0);

  const loadHistory = useCallback(async (id) => {
    if (!id) {
      setMessages([]);
      return;
    }
    setLoadingHistory(true);
    const rows = await fetchChatHistory(id);
    setMessages(
      rows.map((m) => ({
        id: newMessageId(),
        role: m.role,
        text: m.content,
        streaming: false,
      }))
    );
    setLoadingHistory(false);
  }, []);

  useEffect(() => {
    loadHistory(sessionId);
  }, [sessionId, loadHistory]);

  const stopSpeaking = useCallback(() => {
    ttsAbortRef.current = true;
    speakGenRef.current += 1;
    stopAudio(audioRef.current);
    setTtsPhase(null);
  }, []);

  const playMessage = useCallback(
    async (messageId, text) => {
      stopSpeaking();
      ttsAbortRef.current = false;
      const gen = speakGenRef.current;
      setTtsPhase({ messageId, phase: "loading" });

      try {
        await speakAssistantText(text, audioRef.current, {
          shouldStop: () => ttsAbortRef.current || speakGenRef.current !== gen,
          onPhase: (phase) => {
            if (ttsAbortRef.current || speakGenRef.current !== gen) return;
            setTtsPhase({ messageId, phase });
          },
        });
      } catch (err) {
        console.error("TTS error:", err);
      } finally {
        if (speakGenRef.current === gen) {
          setTtsPhase(null);
        }
      }
    },
    [stopSpeaking]
  );

  const sendDraft = useCallback(
    async ({ text, images = [], imagePreviews = [], pageUrls = [] }) => {
      const trimmed = text.trim();
      const displayText =
        trimmed ||
        (images.length
          ? "What do you see in the attached image(s)?"
          : pageUrls.length
            ? "Summarize this page and answer based on its content."
            : "");
      if ((!trimmed && images.length === 0 && pageUrls.length === 0) || sending)
        return;

      stopSpeaking();
      setError(null);
      setSending(true);
      setVisionLoading(false);
      setPageLoading(false);

      const assistantId = newMessageId();
      const userId = newMessageId();

      setMessages((prev) => [
        ...prev,
        {
          id: userId,
          role: "user",
          text: displayText,
          images: imagePreviews,
          pageUrls,
          streaming: false,
        },
        {
          id: assistantId,
          role: "assistant",
          text: "",
          streaming: true,
        },
      ]);

      let assistantText = "";

      try {
        await streamChat(
          sessionId,
          displayText,
          {
            onSession: (id) => {
              setSessionId?.(id);
            },
            onStatus: (data) => {
              if (data?.phase === "vision") setVisionLoading(true);
              if (data?.phase === "page") setPageLoading(true);
            },
            onToken: (token) => {
              setVisionLoading(false);
              setPageLoading(false);
              assistantText += token;
              setMessages((prev) => {
                const next = [...prev];
                const idx = next.findIndex((m) => m.id === assistantId);
                if (idx >= 0) {
                  next[idx] = {
                    ...next[idx],
                    text: assistantText,
                    streaming: true,
                  };
                }
                return next;
              });
            },
            onDone: (text) => {
              assistantText = text || assistantText;
            },
            onError: (msg) => setError(msg),
          },
          { channel: "text", images, pageUrls }
        );

        const finalText = assistantText.trim();

        setMessages((prev) => {
          const next = [...prev];
          const idx = next.findIndex((m) => m.id === assistantId);
          if (idx >= 0) {
            next[idx] = {
              ...next[idx],
              text: finalText || next[idx].text,
              streaming: false,
            };
          }
          return next;
        });

        await refreshSessions?.();

        if (autoSpeak && finalText) {
          await playMessage(assistantId, finalText);
        }
      } catch (err) {
        setError(err.message);
        setMessages((prev) => {
          const next = [...prev];
          const idx = next.findIndex((m) => m.id === assistantId);
          if (idx >= 0 && next[idx].streaming) next.splice(idx, 1);
          return next;
        });
      } finally {
        setSending(false);
        setVisionLoading(false);
        setPageLoading(false);
      }
    },
    [
      sessionId,
      sending,
      setSessionId,
      refreshSessions,
      autoSpeak,
      playMessage,
      stopSpeaking,
    ]
  );

  const reloadHistory = useCallback(() => {
    return loadHistory(sessionId);
  }, [loadHistory, sessionId]);

  return {
    messages,
    loadingHistory,
    sending,
    error,
    sendDraft,
    reloadHistory,
    visionLoading,
    pageLoading,
    autoSpeak,
    setAutoSpeak,
    ttsPhase,
    playMessage,
    stopSpeaking,
  };
}