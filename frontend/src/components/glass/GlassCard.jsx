import { useRef } from 'react';

/**
 * Secondary translucent glass card with optional hover lift and gentle 3D tilt
 * (desktop fine pointer only; respects prefers-reduced-motion).
 */
export function GlassCard({
  children,
  className = '',
  padding = 'p-5',
  interactive = false,
  tilt = false,
  as: Tag = 'div',
}) {
  const cardRef = useRef(null);

  const handleMove = (e) => {
    if (!tilt || !cardRef.current || e.pointerType !== 'mouse') return;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    cardRef.current.style.transform = `perspective(900px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 7).toFixed(2)}deg) translate3d(0, -2px, 0)`;
  };

  const handleLeave = () => {
    if (tilt && cardRef.current) {
      cardRef.current.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)';
    }
  };

  return (
    <Tag
      ref={cardRef}
      onPointerMove={tilt ? handleMove : undefined}
      onPointerLeave={tilt ? handleLeave : undefined}
      className={`gp-card-surface gp-glass-rim relative overflow-hidden ${
        interactive ? 'gp-card-interactive' : ''
      } ${tilt ? 'will-change-transform' : ''} ${padding} ${className}`}
    >
      <div className="relative z-10">{children}</div>
    </Tag>
  );
}
