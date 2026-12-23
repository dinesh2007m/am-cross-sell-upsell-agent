/**
 * Lightweight staggered entrance animation wrapper using GPU transforms.
 * Never delays interactivity or blocks rendering.
 */
export function AnimatedSection({ children, delay = 0, className = '' }) {
  return (
    <div
      className={`gp-animate-enter ${className}`}
      style={delay > 0 ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}
