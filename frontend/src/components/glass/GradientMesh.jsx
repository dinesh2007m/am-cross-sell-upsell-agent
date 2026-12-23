import { useEffect, useRef } from 'react';

/**
 * Multi-layered chromatic mesh + crisp luminous spheres + translucent floating
 * glass rings. Having defined high-saturation shapes BEHIND frosted glass
 * produces authentic optical blur & edge refraction (not flat blurred mush).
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
      targetX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * -28;
      targetY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * -22;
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
      {/* Wide atmospheric aurora halos for deep ambient mood */}
      <div
        className="gp-aurora-halo -top-24 left-[12%] h-[520px] w-[520px]"
        style={{ background: 'radial-gradient(circle, rgba(59,130,246,0.45), transparent 70%)' }}
      />
      <div
        className="gp-aurora-halo top-[10%] right-[8%] h-[480px] w-[480px]"
        style={{ background: 'radial-gradient(circle, rgba(139,92,246,0.4), transparent 70%)' }}
      />
      <div
        className="gp-aurora-halo bottom-[-120px] left-[38%] h-[440px] w-[440px]"
        style={{ background: 'radial-gradient(circle, rgba(34,211,238,0.34), transparent 70%)' }}
      />

      {/* Crisp luminous chromatic orbs positioned so glass surfaces refract them */}
      <div className="gp-mesh-orb gp-mesh-orb-blue" />
      <div className="gp-mesh-orb gp-mesh-orb-violet" />
      <div className="gp-mesh-orb gp-mesh-orb-cyan" />

      {/* Accent floating translucent glass rings for sculptural depth */}
      <div className="gp-glass-ring gp-animate-bob-slow top-[14%] left-[44%] hidden h-28 w-28 lg:block" />
      <div className="gp-glass-ring gp-animate-bob-alt right-[6%] bottom-[16%] hidden h-36 w-36 md:block" />
      <div className="gp-glass-ring gp-animate-bob-slow bottom-[12%] left-[5%] hidden h-20 w-20 md:block" />
    </div>
  );
}
