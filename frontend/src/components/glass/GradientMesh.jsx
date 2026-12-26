import { useEffect, useRef } from 'react';

/**
 * Deep purple / dark-violet atmospheric halos with subtle floating translucent
 * glass rings and gentle desktop pointer parallax.
 */
export function GradientMesh({ parallax = true }) {
  const layerRef = useRef(null);

  useEffect(() => {
    if (!parallax) return undefined;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (prefersReducedMotion || !isFinePointer) return undefined;

    let rafId = null;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const animate = () => {
      currentX += (targetX - currentX) * 0.06;
      currentY += (targetY - currentY) * 0.06;

      if (layerRef.current) {
        layerRef.current.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
      }

      if (Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05) {
        rafId = window.requestAnimationFrame(animate);
      } else {
        rafId = null;
      }
    };

    const handleMove = (e) => {
      targetX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * -24;
      targetY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * -18;
      if (!rafId) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handleMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [parallax]);

  return (
    <div ref={layerRef} className="pointer-events-none absolute inset-[-4%] will-change-transform">
      {/* Wide deep-purple / dark-violet atmospheric halos */}
      <div
        className="gp-aurora-halo -top-24 left-[6%] h-[540px] w-[540px]"
        style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.42), transparent 70%)' }}
      />
      <div
        className="gp-aurora-halo top-[14%] right-[4%] h-[520px] w-[520px]"
        style={{ background: 'radial-gradient(circle, rgba(236,72,153,0.34), transparent 72%)' }}
      />
      <div
        className="gp-aurora-halo bottom-[-140px] left-[36%] h-[460px] w-[460px]"
        style={{ background: 'radial-gradient(circle, rgba(168,85,247,0.32), transparent 72%)' }}
      />

      {/* Soft distant violet orbs */}
      <div className="gp-mesh-orb gp-mesh-orb-blue opacity-45" />
      <div className="gp-mesh-orb gp-mesh-orb-violet opacity-45" />
      <div className="gp-mesh-orb gp-mesh-orb-cyan opacity-40" />

      {/* Minimal sculptural glass ring accents */}
      <div className="gp-glass-ring gp-animate-bob-alt right-[6%] bottom-[14%] hidden h-28 w-28 md:block" />
      <div className="gp-glass-ring gp-animate-bob-slow bottom-[16%] left-[4%] hidden h-20 w-20 md:block" />
    </div>
  );
}
