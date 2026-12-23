/**
 * Primary elevated frosted-glass surface with directional specular rim border,
 * subtle etched micro-grain texture, and deep ambient shadows.
 */
export function GlassPanel({ children, className = '', padding = 'p-7 sm:p-9', as: Tag = 'div' }) {
  return (
    <Tag
      className={`gp-panel-surface gp-glass-rim gp-glass-grain relative overflow-hidden ${padding} ${className}`}
    >
      <div className="relative z-10">{children}</div>
    </Tag>
  );
}
