/**
 * White card with minimal shadow — reuse everywhere for consistent UI.
 */
export default function ShadowCard({ children, className = "" }) {
  return (
    <div
      className={`shadowCard ${className}`.trim()}
      style={{
        background: "var(--bg)",
        borderRadius: "var(--radius)",
        boxShadow: "var(--shadow)",
        padding: "1.25rem",
        border: "1px solid rgba(0,0,0,0.06)",
      }}
    >
      {children}
    </div>
  );
}