/**
 * Glass card — reuse everywhere for consistent surface treatment.
 */
export default function ShadowCard({ children, className = "" }) {
  return <div className={`shadowCard ${className}`.trim()}>{children}</div>;
}