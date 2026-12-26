import { useRef } from 'react';

/**
 * Primary elevated frosted-glass surface with directional reflective border,
 * etched micro-grain, soft purple highlights, and optional gentle desktop
 * 3D tilt + reactive specular sheen.
 */
export function GlassPanel({
  children,
  className = '',
  padding = 'p-7 sm:p-9',
  tilt = false,
  as: Tag = 'div',
}) {
  const panelRef = useRef(null);
  const sheenRef = useRef(null);

  const handlePointerMove = (e) => {
    if (!tilt || !panelRef.current || e.pointerType !== 'mouse') return;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const rect = panelRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * 4.5;
    const rotX = -(py - 0.5) * 3.8;

    panelRef.current.style.transform = `perspective(1200px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;

    if (sheenRef.current) {
      sheenRef.current.style.background = `radial-gradient(360px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(244, 114, 182, 0.14), rgba(168, 85, 247, 0.08) 38%, transparent 72%)`;
      sheenRef.current.style.opacity = '1';
    }
  };

  const handlePointerLeave = () => {
    if (panelRef.current && tilt) {
      panelRef.current.style.transform = 'perspective(1200px) rotateX(0deg) rotateY(0deg)';
    }
    if (sheenRef.current) {
      sheenRef.current.style.opacity = '0';
    }
  };

  return (
    <Tag
      ref={panelRef}
      onPointerMove={tilt ? handlePointerMove : undefined}
      onPointerLeave={tilt ? handlePointerLeave : undefined}
      className={`gp-panel-surface gp-glass-rim gp-glass-grain relative overflow-hidden transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        tilt ? 'will-change-transform' : ''
      } ${padding} ${className}`}
    >
      {/* Subtle cursor-following internal glass reflection sheen */}
      {tilt && (
        <div
          ref={sheenRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] opacity-0 transition-opacity duration-300"
        />
      )}
      <div className="relative z-10">{children}</div>
    </Tag>
  );
}
