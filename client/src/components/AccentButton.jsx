/**
 * Black button; red when primary (active call / main action).
 */
export default function AccentButton({
  children,
  primary = false,
  disabled = false,
  onClick,
  type = "button",
  className = "",
  style,
}) {
  const bg = primary ? "var(--accent)" : "var(--fg)";
  const fg = "var(--bg)";

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={className}
      style={{
        background: disabled ? "var(--muted)" : bg,
        color: fg,
        border: "none",
        borderRadius: "var(--radius)",
        padding: "0.65rem 1.25rem",
        fontSize: "0.9375rem",
        cursor: disabled ? "not-allowed" : "pointer",
        boxShadow: "var(--shadow)",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      {children}
    </button>
  );
}