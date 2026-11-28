import { Bot, MessageSquarePlus, X } from "lucide-react";
import AccentButton from "./AccentButton.jsx";

function groupSessions(sessions) {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startYesterday = new Date(startToday);
  startYesterday.setDate(startYesterday.getDate() - 1);

  const groups = { Today: [], Yesterday: [], Older: [] };

  for (const s of sessions) {
    const d = new Date(s.updatedAt || s.createdAt);
    if (d >= startToday) groups.Today.push(s);
    else if (d >= startYesterday) groups.Yesterday.push(s);
    else groups.Older.push(s);
  }
  return groups;
}

/** Session history list (Cortex-style sidebar). */
export default function Sidebar({
  sessions,
  activeId,
  onNewChat,
  onSelect,
  loading,
  onClose,
  className = "",
}) {
  const groups = groupSessions(sessions);

  return (
    <aside className={`sidebar ${className}`.trim()}>
      <div className="sidebarTopRow">
        <div className="sidebarBrand">
          <span className="sidebarLogoIcon" aria-hidden>
            <Bot size={22} />
          </span>
          <span className="sidebarTitle">JARVIS</span>
        </div>
        {onClose && (
          <button
            type="button"
            className="sidebarCloseBtn"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        )}
      </div>

      <div className="sidebarNewChat">
        <AccentButton
          onClick={() => {
            onNewChat();
            onClose?.();
          }}
          className="sidebarNewChatBtn"
        >
          <MessageSquarePlus size={16} style={{ marginRight: 6, verticalAlign: -3 }} />
          New chat
        </AccentButton>
      </div>

      <nav className="sidebarNav" aria-label="Chat history">
        {loading && <p className="sidebarMuted">Loading…</p>}
        {!loading && sessions.length === 0 && (
          <p className="sidebarMuted">
            No saved chats yet. Start typing — MongoDB stores history.
          </p>
        )}
        {Object.entries(groups).map(([label, items]) =>
          items.length ? (
            <div key={label}>
              <p className="sidebarGroupLabel">{label}</p>
              <ul className="sessionList">
                {items.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className={`sessionItem ${s.id === activeId ? "sessionItemActive" : ""}`}
                      onClick={() => {
                        onSelect(s.id);
                        onClose?.();
                      }}
                    >
                      {s.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null
        )}
      </nav>
    </aside>
  );
}