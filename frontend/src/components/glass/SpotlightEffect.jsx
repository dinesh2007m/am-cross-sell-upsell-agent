import { useEffect, useRef } from 'react';

/**
 * GPU-accelerated soft cursor-following spotlight for desktop fine pointers.
 * Automatically disabled on touch devices and when prefers-reduced-motion is enabled.
 */
export function SpotlightEffect() {
  const spotRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (prefersReducedMotion || !isFinePointer) return undefined;

    let rafId = null;
    let active = false;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.45;
    let currentX = targetX;
    let currentY = targetY;

    const tick = () => {
      currentX += (targetX - currentX) * 0.1;
      currentY += (targetY - currentY) * 0.1;

      if (spotRef.current) {
        spotRef.current.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0) translate(-50%, -50%)`;
        spotRef.current.style.opacity = active ? '1' : '0';
      }

      const settled =
        Math.abs(targetX - currentX) < 0.2 && Math.abs(targetY - currentY) < 0.2;
      if (!settled) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const handleMove = (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      active = true;
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleLeave = () => {
      active = false;
      if (spotRef.current) {
        spotRef.current.style.opacity = '0';
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', handleLeave);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      document.documentElement.removeEventListener('pointerleave', handleLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={spotRef}
      aria-hidden="true"
      className="gp-spotlight pointer-events-none absolute top-0 left-0 h-[520px] w-[520px] rounded-full opacity-0 transition-opacity duration-500 will-change-transform"
    />
  );
}
