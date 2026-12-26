import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface LiquidWaterHandle {
  splash: (normalizedX: number, strength: number, spread?: number) => void;
}

interface Bubble {
  x: number;
  y: number;
  vy: number;
  vx: number;
  r: number;
  life: number;
  maxLife: number;
  ambient?: boolean;
}

const NODE_COUNT = 112;
const TENSION = 0.015; // heavier, thicker fluid gravity feel
const DAMPING = 0.009; // long rolling momentum
const SPREAD = 0.42; // stronger wave coupling across the whole tube
const WATER_LEVEL = 0.56; // single wave body (~44% filled) sitting cleanly below nav text

interface SimState {
  heights: Float32Array;
  velocities: Float32Array;
  leftDeltas: Float32Array;
  rightDeltas: Float32Array;
  surfaceY: Float32Array;
  bubbles: Bubble[];
  width: number;
  height: number;
}

/**
 * Thick, crystal-transparent real-time shallow-water simulation inside the
 * stationary glass navbar. Uses cached gradients, slope-dependent specular
 * glints, bottom-tube caustic light bounce, and suspended micro-bubbles.
 */
export const LiquidWaterCanvas = forwardRef<LiquidWaterHandle>(function LiquidWaterCanvas(
  _props,
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<SimState>({
    heights: new Float32Array(NODE_COUNT),
    velocities: new Float32Array(NODE_COUNT),
    leftDeltas: new Float32Array(NODE_COUNT),
    rightDeltas: new Float32Array(NODE_COUNT),
    surfaceY: new Float32Array(NODE_COUNT),
    bubbles: [],
    width: 612,
    height: 56,
  });

  const spawnBubbles = (normX: number, count: number) => {
    const { bubbles, width, height } = stateRef.current;
    if (bubbles.length >= 34) return;
    for (let b = 0; b < count; b++) {
      bubbles.push({
        x: normX * width + (Math.random() - 0.5) * 34,
        y: height * (WATER_LEVEL + 0.14 + Math.random() * 0.42),
        vy: -(12 + Math.random() * 20),
        vx: (Math.random() - 0.5) * 12,
        r: 0.75 + Math.random() * 1.7,
        life: 0,
        maxLife: 0.8 + Math.random() * 1.1,
      });
    }
  };

  useImperativeHandle(ref, () => ({
    splash(normalizedX: number, strength: number, spread = 5) {
      const { velocities } = stateRef.current;
      const clamped = Math.max(0.03, Math.min(0.97, normalizedX));
      const center = Math.floor(clamped * (NODE_COUNT - 1));

      for (let i = -spread; i <= spread; i++) {
        const idx = center + i;
        if (idx < 0 || idx >= NODE_COUNT) continue;
        const falloff = Math.cos((i / (spread + 1)) * (Math.PI / 2));
        velocities[idx] += strength * falloff;
      }

      if (Math.abs(strength) > 1.2) {
        spawnBubbles(clamped, Math.min(4, Math.floor(Math.abs(strength) / 0.9)));
      }
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const state = stateRef.current;

    let frontGrad: CanvasGradient | null = null;
    let bottomBounce: CanvasGradient | null = null;

    const buildGradients = () => {
      const baseY = state.height * WATER_LEVEL;
      const fg = ctx.createLinearGradient(0, baseY - 10, 0, state.height);
      fg.addColorStop(0, 'rgba(222, 238, 250, 0.165)');
      fg.addColorStop(0.45, 'rgba(190, 218, 240, 0.125)');
      fg.addColorStop(0.88, 'rgba(160, 196, 224, 0.085)');
      fg.addColorStop(1, 'rgba(225, 240, 252, 0.14)');
      frontGrad = fg;

      const bb = ctx.createLinearGradient(0, state.height - 9, 0, state.height);
      bb.addColorStop(0, 'rgba(255, 255, 255, 0)');
      bb.addColorStop(1, 'rgba(235, 246, 255, 0.13)');
      bottomBounce = bb;
    };

    const seedAmbientBubbles = () => {
      const { bubbles, width, height } = state;
      bubbles.length = 0;
      for (let i = 0; i < 12; i++) {
        bubbles.push({
          x: Math.random() * width,
          y: height * (WATER_LEVEL + 0.12 + Math.random() * 0.44),
          vy: -(3 + Math.random() * 5),
          vx: (Math.random() - 0.5) * 6,
          r: 0.65 + Math.random() * 1.35,
          life: Math.random() * 3,
          maxLife: 3 + Math.random() * 3.5,
          ambient: true,
        });
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.width = rect.width;
      state.height = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildGradients();
      if (state.bubbles.length === 0) seedAmbientBubbles();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let lastScrollY = window.scrollY;
    const onScroll = () => {
      if (prefersReduced) return;
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      const tilt = Math.max(-3.0, Math.min(3.0, dy * 0.055));
      if (Math.abs(tilt) < 0.06) return;
      for (let i = 0; i < NODE_COUNT; i++) {
        const bias = (i / (NODE_COUNT - 1)) * 2 - 1;
        state.velocities[i] += bias * tilt * 0.19;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let nextDropAt = 1.4;
    let nextSwellAt = 0.25;
    let inView = true;
    let disposed = false;

    const updateSurfaceY = () => {
      const baseY = state.height * WATER_LEVEL;
      const { heights, surfaceY } = state;
      const inv = 1 / (NODE_COUNT - 1);
      for (let i = 0; i < NODE_COUNT; i++) {
        const u = i * inv;
        const primarySwell = Math.sin(elapsed * 1.25 + u * Math.PI * 2.6) * 5.6;
        const secondaryWave = Math.sin(elapsed * -1.7 + u * Math.PI * 4.5) * 2.6;
        const capillary = Math.sin(elapsed * 2.9 + u * Math.PI * 8.4) * 0.9;
        surfaceY[i] = baseY + heights[i] + primarySwell + secondaryWave + capillary;
      }
    };

    const traceWaveBody = () => {
      const { width, height, surfaceY } = state;
      const step = width / (NODE_COUNT - 1);

      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, surfaceY[0]);

      for (let i = 0; i < NODE_COUNT - 1; i++) {
        const x1 = i * step;
        const y1 = surfaceY[i];
        const x2 = (i + 1) * step;
        const y2 = surfaceY[i + 1];
        ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
      }

      ctx.lineTo(width, surfaceY[NODE_COUNT - 1]);
      ctx.lineTo(width, height);
      ctx.closePath();
    };

    const stepPhysics = (dt: number) => {
      const { heights, velocities, leftDeltas, rightDeltas, bubbles, width, height } = state;
      const factor = dt * 60;

      if (elapsed >= nextSwellAt) {
        const fromLeft = Math.sin(elapsed * 0.62) >= 0;
        const pos = fromLeft ? 0.12 : 0.88;
        const center = Math.floor(pos * (NODE_COUNT - 1));
        for (let i = -7; i <= 7; i++) {
          const idx = center + i;
          if (idx < 0 || idx >= NODE_COUNT) continue;
          const falloff = Math.cos((i / 8) * (Math.PI / 2));
          velocities[idx] += (fromLeft ? 1.55 : -1.55) * falloff;
        }
        nextSwellAt = elapsed + 2.2;
      }

      if (elapsed >= nextDropAt) {
        const rx = 0.16 + Math.random() * 0.68;
        const center = Math.floor(rx * (NODE_COUNT - 1));
        const amp = 1.9 + Math.random() * 1.5;
        for (let i = -4; i <= 4; i++) {
          const idx = center + i;
          if (idx < 0 || idx >= NODE_COUNT) continue;
          velocities[idx] += amp * Math.cos((i / 5) * (Math.PI / 2));
        }
        spawnBubbles(rx, 2);
        nextDropAt = elapsed + 2.5 + Math.random() * 1.9;
      }

      for (let i = 0; i < NODE_COUNT; i++) {
        const acc = -TENSION * heights[i] - DAMPING * velocities[i];
        velocities[i] += acc * factor;
        heights[i] += velocities[i] * factor;
        if (heights[i] > 16) heights[i] = 16;
        if (heights[i] < -16) heights[i] = -16;
      }

      for (let pass = 0; pass < 6; pass++) {
        for (let i = 0; i < NODE_COUNT; i++) {
          if (i > 0) {
            leftDeltas[i] = SPREAD * (heights[i] - heights[i - 1]);
            velocities[i - 1] += leftDeltas[i] * factor * 0.28;
          }
          if (i < NODE_COUNT - 1) {
            rightDeltas[i] = SPREAD * (heights[i] - heights[i + 1]);
            velocities[i + 1] += rightDeltas[i] * factor * 0.28;
          }
        }
        for (let i = 0; i < NODE_COUNT; i++) {
          if (i > 0) heights[i - 1] += leftDeltas[i] * 0.22;
          if (i < NODE_COUNT - 1) heights[i + 1] += rightDeltas[i] * 0.22;
        }
      }

      velocities[0] *= 0.965;
      velocities[NODE_COUNT - 1] *= 0.965;

      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.life += dt;
        b.y += b.vy * dt;
        b.x += (b.vx + Math.sin(elapsed * 3.8 + i * 1.1) * 8) * dt;
        if (b.x < 8) b.x = width - 8;
        if (b.x > width - 8) b.x = 8;

        if (b.life >= b.maxLife || b.y < height * (WATER_LEVEL - 0.1)) {
          if (b.ambient) {
            b.x = Math.random() * width;
            b.y = height * (0.72 + Math.random() * 0.22);
            b.life = 0;
          } else {
            bubbles.splice(i, 1);
          }
        }
      }
    };

    const render = () => {
      const { width, height, bubbles, surfaceY } = state;
      if (width === 0 || height === 0) return;

      updateSurfaceY();
      ctx.clearRect(0, 0, width, height);

      const step = width / (NODE_COUNT - 1);

      traceWaveBody();
      if (frontGrad) {
        ctx.fillStyle = frontGrad;
        ctx.fill();
      }

      ctx.save();
      ctx.clip();

      // Diagonal drifting refraction caustics inside the water volume
      for (let i = 2; i < NODE_COUNT - 2; i += 5) {
        const slope = Math.abs(surfaceY[i + 2] - surfaceY[i - 2]);
        const x = i * step + Math.sin(elapsed * 1.6 + i * 0.35) * 6;
        const alpha = Math.min(0.09, 0.012 + slope * 0.016);
        ctx.fillStyle = `rgba(240, 248, 255, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(x - 9, 0);
        ctx.lineTo(x + 9, 0);
        ctx.lineTo(x + 20, height);
        ctx.lineTo(x + 2, height);
        ctx.closePath();
        ctx.fill();
      }

      // Slope-only specular glints along tilted wave faces
      ctx.lineWidth = 1.4;
      for (let i = 1; i < NODE_COUNT - 2; i++) {
        const y1 = surfaceY[i];
        const y2 = surfaceY[i + 1];
        const glint = Math.min(0.52, Math.max(0, Math.abs(y2 - y1) * 0.58 - 0.14));
        if (glint <= 0.02) continue;
        ctx.beginPath();
        ctx.moveTo(i * step, y1 + 0.8);
        ctx.lineTo((i + 1) * step, y2 + 0.8);
        ctx.strokeStyle = `rgba(255, 255, 255, ${glint})`;
        ctx.stroke();
      }

      if (bottomBounce) {
        ctx.fillStyle = bottomBounce;
        ctx.fillRect(0, height - 9, width, 9);
      }

      // Suspended & rising micro-bubbles
      ctx.lineWidth = 0.6;
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        const fade = b.ambient
          ? Math.sin((b.life / b.maxLife) * Math.PI)
          : 1 - b.life / b.maxLife;
        if (fade <= 0) continue;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.14 * fade})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.34 * fade})`;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(0.25, b.r * 0.28), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.55 * fade})`;
        ctx.fill();
      }

      ctx.restore();
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const loop = (now: number) => {
      rafId = 0;
      if (disposed || !inView || document.hidden) return;
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;
      stepPhysics(dt);
      render();
      rafId = requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (disposed || prefersReduced || rafId || !inView || document.hidden) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0 }
    );
    io.observe(canvas);
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (prefersReduced) {
      render();
    } else {
      for (let i = 0; i < NODE_COUNT; i++) {
        const u = i / (NODE_COUNT - 1);
        state.velocities[i] = Math.sin(u * Math.PI * 2.5) * 1.45;
      }
      startLoop();
    }

    return () => {
      disposed = true;
      stopLoop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full rounded-full z-0"
    />
  );
});
