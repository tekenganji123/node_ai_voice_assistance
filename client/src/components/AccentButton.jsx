/**
 * Glass button; ember gradient when primary (active call / main action).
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
  const classes = ["accentBtn", primary ? "accentBtnPrimary" : "", className]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={classes}
      style={style}
    >
      {children}
    </button>
  );
}