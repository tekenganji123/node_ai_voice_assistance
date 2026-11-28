/**
 * Session list and history from the API.
 */

export async function fetchSessions() {
  const res = await fetch("/api/sessions");
  if (!res.ok) return [];
  const data = await res.json();
  return data.sessions ?? [];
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