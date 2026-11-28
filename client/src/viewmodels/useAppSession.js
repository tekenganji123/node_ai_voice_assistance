import { useCallback, useEffect, useState } from "react";
import { fetchSessions } from "../models/SessionApiClient.js";

/** Sidebar session list (active session comes from the URL). */
export function useAppSession() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  const refreshSessions = useCallback(async () => {
    const list = await fetchSessions();
    setSessions(list);
    return list;
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const list = await fetchSessions();
      if (!alive) return;
      setSessions(list);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  return { sessions, loading, refreshSessions };
}