import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';

const VERTEX_SHADER = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;
uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uPointer;
uniform float uTheme; // 1.0 = dark obsidian-violet, 0.0 = light pearl-lavender

// Smooth polynomial minimum for organic liquid surface tension
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

mat2 rot(float a) {
  float s = sin(a);
  float c = cos(a);
  return mat2(c, -s, s, c);
}

// Signed distance field for the morphing glossy 3D liquid sculpture
float mapScene(vec3 p) {
  float t = uTime * 0.52;

  // Smooth continuous rotation + subtle cursor responsiveness
  p.xz *= rot(t * 0.34 + uPointer.x * 0.35);
  p.yz *= rot(sin(t * 0.25) * 0.32 - uPointer.y * 0.28);

  // Subtle organic liquid twist along Y axis
  float twist = sin(p.y * 1.55 + t * 0.9) * 0.14;
  p.xz *= rot(twist);

  // Core sculpted liquid body with gentle silk ripples
  float ripple =
    sin(p.x * 2.35 + t * 1.15) *
    cos(p.y * 2.15 - t * 0.85) *
    sin(p.z * 2.25 + t * 0.72) * 0.11;
  float d = length(p * vec3(0.95, 1.06, 0.96)) - 0.86 + ripple;

  // 5 orbiting fluid lobes continuously merging and pulling apart
  vec3 p1 = p - vec3(sin(t * 0.92) * 0.74, cos(t * 0.71) * 0.62, sin(t * 0.53) * 0.42);
  vec3 p2 = p - vec3(cos(t * 0.78 + 1.8) * 0.82, sin(t * 0.63 + 0.7) * 0.56, cos(t * 0.69) * 0.48);
  vec3 p3 = p - vec3(sin(t * 0.64 + 3.6) * 0.68, cos(t * 0.88 + 2.2) * 0.72, sin(t * 0.47 + 1.1) * 0.44);
  vec3 p4 = p - vec3(cos(t * 0.57 + 4.9) * 0.64, sin(t * 0.95 + 3.8) * 0.48, cos(t * 0.83 + 2.6) * 0.52);
  vec3 p5 = p - vec3(sin(t * 1.06 + 2.4) * 0.5, sin(t * 0.48 + 5.1) * 0.76, cos(t * 0.61 + 0.9) * 0.36);

  d = smin(d, length(p1) - (0.44 + 0.05 * sin(t * 1.3)), 0.54);
  d = smin(d, length(p2) - (0.41 + 0.06 * cos(t * 1.1)), 0.56);
  d = smin(d, length(p3) - (0.37 + 0.05 * sin(t * 0.95 + 1.2)), 0.52);
  d = smin(d, length(p4) - (0.34 + 0.05 * cos(t * 1.25 + 2.4)), 0.50);
  d = smin(d, length(p5) - (0.30 + 0.04 * sin(t * 1.4 + 0.8)), 0.46);

  return d;
}

// Fast tetrahedron surface normal calculation
vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(1.0, -1.0) * 0.0022;
  return normalize(
    e.xyy * mapScene(p + e.xyy) +
    e.yyx * mapScene(p + e.yyx) +
    e.yxy * mapScene(p + e.yxy) +
    e.xxx * mapScene(p + e.xxx)
  );
}

// Cosine iridescence palette (deep violet -> electric purple -> glossy magenta-pink)
vec3 iridescentPalette(float t, float darkMode) {
  if (darkMode > 0.5) {
    vec3 a = vec3(0.56, 0.24, 0.74);
    vec3 b = vec3(0.42, 0.24, 0.30);
    vec3 c = vec3(1.0, 0.85, 0.95);
    vec3 d = vec3(0.05, 0.22, 0.34);
    return a + b * cos(6.28318 * (c * t + d));
  }
  vec3 a = vec3(0.72, 0.52, 0.88);
  vec3 b = vec3(0.28, 0.24, 0.16);
  vec3 c = vec3(1.0, 0.9, 0.95);
  vec3 d = vec3(0.04, 0.22, 0.36);
  return a + b * cos(6.28318 * (c * t + d));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / min(uResolution.x, uResolution.y);
  // Subtle floating bob on the entire sculpture
  float floatY = sin(uTime * 0.65) * 0.045;
  uv.y -= floatY;

  vec3 ro = vec3(0.0, 0.0, 3.85);
  vec3 rd = normalize(vec3(uv * 1.15, -1.55));

  // Fast bounding sphere reject for non-object pixels
  float b = dot(ro, rd);
  float c = dot(ro, ro) - 2.35 * 2.35;
  float disc = b * b - c;
  if (disc < 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float tRay = max(0.0, -b - sqrt(disc));
  float tMax = min(6.6, -b + sqrt(disc));
  bool hit = false;
  vec3 p = ro;

  for (int i = 0; i < 46; i++) {
    p = ro + rd * tRay;
    float d = mapScene(p);
    if (d < 0.0024) {
      hit = true;
      break;
    }
    tRay += d * 0.88;
    if (tRay > tMax) break;
  }

  if (!hit) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec3 N = calcNormal(p);
  vec3 V = normalize(-rd);

  // Studio 3-point glossy lighting rig (subtle cursor highlight shift)
  vec3 L1 = normalize(vec3(-0.65 + uPointer.x * 0.25, 0.85 - uPointer.y * 0.15, 0.92)); // Key softbox
  vec3 L2 = normalize(vec3(0.85, -0.55, 0.62));                                        // Pink-magenta rim
  vec3 L3 = normalize(vec3(0.15, 0.95, -0.45));                                        // Overhead crown sheen

  float ndvRaw = max(dot(N, V), 0.0);
  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  float fresnel = pow(max(1.0 - ndvRaw, 0.0001), 2.65);
  float edgeGlow = pow(max(1.0 - ndvRaw, 0.0001), 4.8);

  // Blinn-Phong dual clearcoat specular lobes (creates crisp wet liquid reflections)
  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);
  vec3 H3 = normalize(L3 + V);

  float specKeyTight = pow(max(dot(N, H1), 0.0001), 110.0);
  float specKeyBroad = pow(max(dot(N, H1), 0.0001), 18.0);
  float specRim = pow(max(dot(N, H2), 0.0001), 34.0);
  float specCrown = pow(max(dot(N, H3), 0.0001), 56.0);

  // Fake studio curved reflection ribbon using reflected view ray
  vec3 R = reflect(-V, N);
  float ribbon = smoothstep(0.32, 0.82, sin(R.y * 3.8 + R.x * 1.9 + uTime * 0.3) * 0.5 + 0.5);
  float ribbonHighlight = pow(max(ribbon, 0.0001), 6.0) * (0.28 + 0.72 * fresnel);

  // Subsurface scattering glow for thick translucent purple-pink glass look
  float sss = pow(max(dot(V, -L2 + N * 0.5), 0.0001), 2.8);

  // Iridescent color shift along normal & position
  float iridT = clamp(0.15 + fresnel * 0.65 + N.y * 0.22 + sin(p.x * 1.2 + uTime * 0.25) * 0.12, 0.0, 1.0);
  vec3 iridColor = iridescentPalette(iridT, uTheme);

  vec3 color;
  if (uTheme > 0.5) {
    // Dark Mode: Deep plum shadows, electric violet body, glossy magenta-pink reflections
    vec3 deepPlum = vec3(0.11, 0.025, 0.23);
    vec3 violetCore = vec3(0.46, 0.15, 0.86);
    vec3 hotPink = vec3(0.95, 0.29, 0.69);
    vec3 softLilac = vec3(0.98, 0.84, 0.99);

    color = mix(deepPlum, violetCore, diff1 * 0.85);
    color = mix(color, iridColor, 0.42 + fresnel * 0.35);
    color += hotPink * (diff2 * 0.48 + sss * 0.52 + fresnel * 0.42);
    color += vec3(0.68, 0.38, 1.0) * edgeGlow * 0.88;
    color += softLilac * (specKeyBroad * 0.46 + ribbonHighlight * 0.55 + specCrown * 0.42);
    color += vec3(1.0, 0.92, 0.99) * specKeyTight * 1.35;
    color += vec3(1.0, 0.46, 0.82) * specRim * 0.72;
  } else {
    // Light Mode: Pearlescent orchid-lavender liquid glass with bright studio softboxes
    vec3 lavenderShade = vec3(0.48, 0.27, 0.78);
    vec3 orchidMid = vec3(0.76, 0.46, 0.94);
    vec3 rosePearl = vec3(0.98, 0.54, 0.80);
    vec3 purePearl = vec3(1.0, 0.97, 1.0);

    color = mix(lavenderShade, orchidMid, 0.32 + diff1 * 0.68);
    color = mix(color, iridColor, 0.35 + fresnel * 0.3);
    color += rosePearl * (diff2 * 0.34 + sss * 0.38 + fresnel * 0.34);
    color += vec3(0.85, 0.68, 1.0) * edgeGlow * 0.55;
    color += purePearl * (specKeyBroad * 0.52 + ribbonHighlight * 0.62 + specCrown * 0.5);
    color += vec3(1.0) * specKeyTight * 1.15;
    color += vec3(1.0, 0.72, 0.90) * specRim * 0.45;
  }

  // Soft edge feathering while preserving bright glossy Fresnel rims
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float alpha = mix(0.86, 0.99, smoothstep(0.0, 0.09, ndv));

  // Subtle tone mapping to keep glossy peaks velvety instead of clipped
  color = color / (1.0 + color * 0.26);
  color = pow(clamp(color, 0.0001, 1.0), vec3(0.95));

  gl_FragColor = vec4(color * alpha, alpha);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Fallback CSS glossy organic sculpture used when WebGL is unavailable.
 */
function LiquidFallback({ isDark }) {
  return (
    <div
      aria-hidden="true"
      className="gp-liquid-fallback relative h-full w-full"
      data-theme={isDark ? 'dark' : 'light'}
    />
  );
}

/**
 * Zero-dependency real-time WebGL GLSL raymarched glossy 3D purple-pink liquid
 * sculpture. Continuously morphs, rotates, and floats behind glass surfaces.
 *
 * - Automatically pauses when tab is hidden.
 * - Renders a crisp single static frame when `prefers-reduced-motion` is set.
 * - Caps DPR for efficient CPU/GPU usage on high-DPI displays and mobile.
 */
export function LiquidSculpture({ className = '' }) {
  const { isDark } = useTheme();
  const canvasRef = useRef(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const isDarkRef = useRef(isDark);
  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let gl = null;
    try {
      gl = canvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        powerPreference: 'default',
      });
    } catch {
      setFallbackMode(true);
      return undefined;
    }

    if (!gl) {
      setFallbackMode(true);
      return undefined;
    }

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vert || !frag) {
      if (vert) gl.deleteShader(vert);
      if (frag) gl.deleteShader(frag);
      setFallbackMode(true);
      return undefined;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      setFallbackMode(true);
      return undefined;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const aPosition = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, 'uResolution');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uPointer = gl.getUniformLocation(program, 'uPointer');
    const uTheme = gl.getUniformLocation(program, 'uTheme');

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    let rafId = null;
    let hidden = document.hidden;
    let contextLost = false;
    const startTime = performance.now();
    const pointer = { tx: 0, ty: 0, x: 0, y: 0 };

    const resize = () => {
      if (!canvas || contextLost) return;
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(rect.width, 1);
      const cssH = Math.max(rect.height, 1);
      // Balanced DPR cap keeps shader silky 60fps across laptops, desktops & phones
      const maxDpr = cssW < 520 ? 1.15 : 1.5;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const w = Math.floor(cssW * dpr);
      const h = Math.floor(cssH * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    const draw = (elapsedSeconds) => {
      if (contextLost) return;
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsedSeconds);
      gl.uniform2f(uPointer, pointer.x, pointer.y);
      gl.uniform1f(uTheme, isDarkRef.current ? 1.0 : 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const tick = (now) => {
      if (hidden || contextLost) {
        rafId = null;
        return;
      }
      draw((now - startTime) * 0.001);
      rafId = window.requestAnimationFrame(tick);
    };

    resize();

    if (prefersReducedMotion) {
      draw(2.4);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    const onPointerMove = (e) => {
      pointer.tx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2.0;
      pointer.ty = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2.0;
    };

    const onVisibilityChange = () => {
      hidden = document.hidden;
      if (hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!hidden && !prefersReducedMotion && !rafId && !contextLost) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onContextLost = (e) => {
      e.preventDefault();
      contextLost = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      setFallbackMode(true);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resize();
            if (prefersReducedMotion) draw(2.4);
          })
        : null;
    resizeObserver?.observe(canvas);

    window.addEventListener('resize', resize);
    if (isFinePointer && !prefersReducedMotion) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (!contextLost) {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.deleteShader(vert);
        gl.deleteShader(frag);
      }
    };
  }, []);

  // Re-render a single static frame immediately when theme toggles under reduced motion
  useEffect(() => {
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion && canvasRef.current && !fallbackMode) {
      window.dispatchEvent(new Event('resize'));
    }
  }, [isDark, fallbackMode]);

  if (fallbackMode) {
    return (
      <div className={`pointer-events-none ${className}`} aria-hidden="true">
        <LiquidFallback isDark={isDark} />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
