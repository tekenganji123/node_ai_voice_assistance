import { useCallback, useEffect, useReducer, useRef } from "react";
import { streamChat } from "../models/ChatApiClient.js";
import { SpeechRecognitionService } from "../models/SpeechRecognitionService.js";
import { fetchAudio, playAudioUrl } from "../models/TtsApiClient.js";
import {
  initialVoiceCallState,
  voiceCallReducer,
} from "../models/VoiceCallState.js";

/** Delay after TTS before mic restarts (reduces speaker bleed). */
const RESUME_LISTEN_MS = 450;

/**
 * ViewModel: listen → chat (Ollama) → speak (TTS) → listen again.
 * Mic opens only after all TTS finishes (or user presses Stop speaking).
 */
export function useVoiceCallViewModel({
  sessionId = null,
  setSessionId,
  onTurnComplete,
} = {}) {
  const [state, dispatch] = useReducer(voiceCallReducer, initialVoiceCallState);
  const sessionRef = useRef(sessionId);
  const listenRef = useRef(null);
  const audioRef = useRef(new Audio());
  const processingRef = useRef(false);
  const lastFinalRef = useRef("");
  const callActiveRef = useRef(false);
  const abortSpeakRef = useRef(false);
  const assistantSpeakingRef = useRef(false);
  const resumeTimerRef = useRef(null);
  const chatAbortRef = useRef(null);
  /** True only when the UI is in open-mic listening (not thinking/speaking). */
  const micOpenRef = useRef(false);

  useEffect(() => {
    callActiveRef.current = state.callActive;
  }, [state.callActive]);

  useEffect(() => {
    sessionRef.current = sessionId ?? sessionRef.current;
    if (sessionId) {
      dispatch({ type: "SET_SESSION", sessionId });
    }
  }, [sessionId]);

  const clearResumeTimer = useCallback(() => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  }, []);

  const pauseListening = useCallback(() => {
    clearResumeTimer();
    micOpenRef.current = false;
    listenRef.current?.pause();
    dispatch({ type: "SET_INTERIM", text: "" });
  }, [clearResumeTimer]);

  /** Turn mic on after delay; Listening status matches open mic. */
  const scheduleOpenMic = useCallback(() => {
    clearResumeTimer();
    if (!callActiveRef.current) return;
    resumeTimerRef.current = setTimeout(() => {
      micOpenRef.current = true;
      listenRef.current?.resume();
      dispatch({ type: "SET_PHASE", phase: "listening" });
      dispatch({ type: "SET_INTERIM", text: "" });
      resumeTimerRef.current = null;
    }, RESUME_LISTEN_MS);
  }, [clearResumeTimer]);

  const openMicForUser = useCallback(() => {
    if (!callActiveRef.current || abortSpeakRef.current) return;
    scheduleOpenMic();
  }, [scheduleOpenMic]);

  const stopSpeaking = useCallback(() => {
    assistantSpeakingRef.current = false;
    const el = audioRef.current;
    el.pause();
    el.removeAttribute("src");
  }, []);

  const stopAssistantSpeaking = useCallback(() => {
    abortSpeakRef.current = true;
    stopSpeaking();
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    processingRef.current = false;
    abortSpeakRef.current = false;

    if (callActiveRef.current) {
      scheduleOpenMic();
    }
  }, [scheduleOpenMic, stopSpeaking]);

  const speakChunk = useCallback(
    async (text) => {
      const trimmed = text.trim();
      if (!trimmed || abortSpeakRef.current) return;

      assistantSpeakingRef.current = true;
      pauseListening();
      dispatch({ type: "SET_PHASE", phase: "speaking" });

      const url = await fetchAudio(trimmed);
      if (abortSpeakRef.current) {
        URL.revokeObjectURL(url);
        assistantSpeakingRef.current = false;
        return;
      }
      await playAudioUrl(url, audioRef.current);
      assistantSpeakingRef.current = false;
    },
    [pauseListening]
  );

  const drainBuffer = useCallback(
    async (bufferRef) => {
      const pattern = /^(.*?[.!?])\s*/s;
      let match = bufferRef.current.match(pattern);
      while (match && !abortSpeakRef.current) {
        const sentence = match[1].trim();
        bufferRef.current = bufferRef.current.slice(match[0].length);
        if (sentence) await speakChunk(sentence);
        match = bufferRef.current.match(pattern);
      }
    },
    [speakChunk]
  );

  const handleUserUtterance = useCallback(
    async (text) => {
      const trimmed = text.trim();
      if (!trimmed || processingRef.current) return;
      if (assistantSpeakingRef.current) return;
      if (trimmed === lastFinalRef.current) return;
      lastFinalRef.current = trimmed;

      pauseListening();

      abortSpeakRef.current = false;
      chatAbortRef.current = new AbortController();
      processingRef.current = true;
      dispatch({ type: "SET_PHASE", phase: "thinking" });
      dispatch({ type: "ADD_LINE", role: "user", text: trimmed });

      const tokenBuffer = { current: "" };
      let fullReply = "";
      const signal = chatAbortRef.current.signal;

      try {
        await streamChat(
          sessionRef.current,
          trimmed,
          {
            onSession: (id) => {
              sessionRef.current = id;
              setSessionId?.(id);
              dispatch({ type: "SET_SESSION", sessionId: id });
            },
            onToken: async (token) => {
              if (abortSpeakRef.current) return;
              fullReply += token;
              tokenBuffer.current += token;
              await drainBuffer(tokenBuffer);
            },
            onDone: (text) => {
              fullReply = text || fullReply;
            },
            onError: (msg) => dispatch({ type: "SET_ERROR", message: msg }),
          },
          { signal, channel: "voice" }
        );

        if (abortSpeakRef.current) {
          return;
        }

        const tail = tokenBuffer.current.trim();
        tokenBuffer.current = "";
        if (tail && !abortSpeakRef.current) {
          await speakChunk(tail);
        }

        if (fullReply.trim()) {
          dispatch({ type: "ADD_LINE", role: "assistant", text: fullReply.trim() });
        }

        if (!abortSpeakRef.current) {
          await onTurnComplete?.();
        }

        if (callActiveRef.current && !abortSpeakRef.current) {
          openMicForUser();
        }
      } catch (err) {
        if (err.name === "AbortError" || abortSpeakRef.current) {
          return;
        }
        dispatch({ type: "SET_ERROR", message: err.message });
        if (callActiveRef.current) {
          openMicForUser();
        }
      } finally {
        chatAbortRef.current = null;
        if (!abortSpeakRef.current) {
          processingRef.current = false;
        }
        lastFinalRef.current = "";
      }
    },
    [drainBuffer, speakChunk, openMicForUser, pauseListening, setSessionId, onTurnComplete]
  );

  const startCall = useCallback(() => {
    dispatch({ type: "CLEAR_ERROR" });
    dispatch({ type: "CALL_START" });
    abortSpeakRef.current = false;
    micOpenRef.current = true;

    const stt = new SpeechRecognitionService();
    if (!stt.isSupported()) {
      dispatch({ type: "SET_ERROR", message: "Use Chrome for voice recognition." });
      dispatch({ type: "CALL_END" });
      return;
    }

    listenRef.current = stt.start({
      onInterim: (t) => {
        if (t && micOpenRef.current) {
          dispatch({ type: "SET_INTERIM", text: t });
        }
      },
      onFinal: (t) => {
        if (t && micOpenRef.current) {
          handleUserUtterance(t);
        }
      },
      onError: (e) => {
        if (e !== "no-speech" && e !== "aborted") {
          dispatch({ type: "SET_ERROR", message: e });
        }
      },
    });
  }, [handleUserUtterance]);

  const endCall = useCallback(() => {
    clearResumeTimer();
    micOpenRef.current = false;
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    listenRef.current?.stop();
    listenRef.current = null;
    abortSpeakRef.current = true;
    stopSpeaking();
    dispatch({ type: "CALL_END" });
  }, [clearResumeTimer, stopSpeaking]);

  useEffect(() => {
    return () => {
      clearResumeTimer();
      chatAbortRef.current?.abort();
      listenRef.current?.stop();
      stopSpeaking();
    };
  }, [clearResumeTimer, stopSpeaking]);

  return { state, startCall, endCall, stopAssistantSpeaking };
}