/**
 * Session list and history from the API.
 */

export async function fetchSessions() {
  const res = await fetch("/api/sessions");
  if (!res.ok) return [];
  const data = await res.json();
  return data.sessions ?? [];
}

export async function createSession() {
  const res = await fetch("/api/sessions", { method: "POST" });
  if (res.ok) {
    const data = await res.json();
    return data.id;
  }
  return crypto.randomUUID();
}

export async function fetchChatHistory(sessionId) {
  if (!sessionId) return [];
  const res = await fetch(`/api/chat/history/${sessionId}`);
  if (!res.ok) return [];
  const data = await res.json();
  return (data.messages ?? []).filter(
    (m) => m.role === "user" || m.role === "assistant"
  );
}

const STORAGE_KEY = "activeSessionId";

export function loadStoredSessionId() {
  return localStorage.getItem(STORAGE_KEY);
}

export function storeSessionId(id) {
  if (id) localStorage.setItem(STORAGE_KEY, id);
}