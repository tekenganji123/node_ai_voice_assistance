import { useCallback, useEffect, useState } from "react";
import {
  createSession,
  fetchSessions,
  loadStoredSessionId,
  storeSessionId,
} from "../models/SessionApiClient.js";

/**
 * Active chat session + sidebar list (shared by text and voice).
 */
export function useAppSession() {
  const [sessionId, setSessionIdState] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  const setSessionId = useCallback((id) => {
    setSessionIdState(id);
    storeSessionId(id);
  }, []);

  const refreshSessions = useCallback(async () => {
    const list = await fetchSessions();
    setSessions(list);
    return list;
  }, []);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    const list = await refreshSessions();
    const stored = loadStoredSessionId();
    const pick =
      stored && list.some((s) => s.id === stored)
        ? stored
        : list[0]?.id ?? (await createSession());
    setSessionId(pick);
    setLoading(false);
  }, [refreshSessions, setSessionId]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const newChat = useCallback(async () => {
    const id = await createSession();
    setSessionId(id);
    await refreshSessions();
    return id;
  }, [refreshSessions, setSessionId]);

  const selectSession = useCallback(
    (id) => {
      setSessionId(id);
    },
    [setSessionId]
  );

  return {
    sessionId,
    setSessionId,
    sessions,
    loading,
    newChat,
    selectSession,
    refreshSessions,
  };
}