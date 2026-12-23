import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { GradientMesh } from './GradientMesh';
import { SpotlightEffect } from './SpotlightEffect';

/**
 * Full-viewport living glassmorphism environment shared across GrowthPilot AI pages.
 * Composes base gradient, optional muted local video fallback, chromatic GradientMesh,
 * subtle architectural grid, low-density Canvas particles, and cursor SpotlightEffect.
 */
export function AmbientBackground({ videoSrc = '', showParticles = true, parallax = true }) {
  const { isDark } = useTheme();
  const canvasRef = useRef(null);
  const [videoFailed, setVideoFailed] = useState(false);

  const isDarkRef = useRef(isDark);
  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    if (!showParticles) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = null;
    let hidden = document.hidden;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const count = width < 768 ? 16 : 34;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.2,
      vy: (Math.random() - 0.5) * 0.16 - 0.03,
      r: Math.random() * 1.4 + 0.55,
      a: Math.random() * 0.38 + 0.16,
      phase: Math.random() * Math.PI * 2,
    }));

    const pointer = { x: -999, y: -999, active: false };

    const drawFrame = (time = 0) => {
      ctx.clearRect(0, 0, width, height);
      const dark = isDarkRef.current;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;

          if (isFinePointer && pointer.active) {
            const dx = pointer.x - p.x;
            const dy = pointer.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 32 && dist < 170) {
              const pull = (1 - dist / 170) * 0.012;
              p.x += dx * pull;
              p.y += dy * pull;
            }
          }

          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
          if (p.y < -10) p.y = height + 10;
          if (p.y > height + 10) p.y = -10;
        }

        const twinkle = 0.72 + Math.sin(time * 0.001 + p.phase) * 0.28;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = dark
          ? `rgba(191, 219, 254, ${(p.a * twinkle * 0.78).toFixed(3)})`
          : `rgba(79, 70, 229, ${(p.a * twinkle * 0.3).toFixed(3)})`;
        ctx.fill();
      }
    };

    const tick = (time) => {
      if (hidden) {
        rafId = null;
        return;
      }
      drawFrame(time);
      rafId = window.requestAnimationFrame(tick);
    };

    const onMove = (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };
    const onVisibility = () => {
      hidden = document.hidden;
      if (hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!hidden && !prefersReducedMotion && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (prefersReducedMotion) {
      drawFrame(0);
    } else {
      rafId = window.requestAnimationFrame(tick);
      if (isFinePointer) {
        window.addEventListener('pointermove', onMove, { passive: true });
        document.documentElement.addEventListener('pointerleave', onLeave);
      }
    }

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [showParticles]);

  const showVideo = Boolean(videoSrc) && !videoFailed;

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <div className="gp-ambient-base absolute inset-0" />

      {showVideo && (
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onError={() => setVideoFailed(true)}
          className="absolute inset-0 h-full w-full object-cover opacity-[0.12] mix-blend-screen dark:opacity-[0.18]"
        >
          <source src={videoSrc} type="video/mp4" />
        </video>
      )}

      <GradientMesh parallax={parallax} />
      <div className="gp-grid absolute inset-0" />
      {showParticles && <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />}
      <SpotlightEffect />
    </div>
  );
}
