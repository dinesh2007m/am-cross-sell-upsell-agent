import { useRef } from 'react';

const VARIANT_CLASSES = {
  primary: 'gp-btn-primary',
  glass: 'gp-btn-glass',
  ghost:
    'text-[var(--gp-text-secondary)] hover:text-[var(--gp-text-primary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors',
};

/**
 * Reusable Glassmorphism button with subtle magnetic hover on `primary` variant.
 * Respects touch devices and prefers-reduced-motion.
 */
export function GlassButton({
  children,
  variant = 'primary',
  magnetic = variant === 'primary',
  className = '',
  disabled = false,
  ...props
}) {
  const ref = useRef(null);

  const handleMove = (e) => {
    if (!magnetic || disabled || !ref.current || e.pointerType !== 'mouse') return;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const rect = ref.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 7;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 5;
    ref.current.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
  };

  const handleLeave = () => {
    if (ref.current) {
      ref.current.style.transform = 'translate3d(0, 0, 0)';
    }
  };

  return (
    <button
      ref={ref}
      disabled={disabled}
      onPointerMove={magnetic ? handleMove : undefined}
      onPointerLeave={magnetic ? handleLeave : undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-65 ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
