import { useEffect, useRef } from 'react';
import type { ThemeMode } from '../lib/storage';

interface SnowEffectProps {
  active: boolean;
  theme: ThemeMode;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
}

interface PuffParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

interface ButtonSnowState {
  el: HTMLElement;
  rect: DOMRect;
  /** Accumulated snow height per horizontal bucket (in CSS px) */
  heights: Float32Array;
  seedOffset: number;
}

const BUCKET_PX = 8;
const MAX_SNOW_HEIGHT = 12;
const MIN_BTN_WIDTH = 90;
const MIN_BTN_HEIGHT = 36;
const TARGET_FLAKES = 42;

function createFlake(width: number, height: number, spawnAbove: boolean): Snowflake {
  return {
    x: Math.random() * width,
    y: spawnAbove ? -10 - Math.random() * 40 : Math.random() * height,
    r: 1.4 + Math.random() * 2.4,
    vy: 26 + Math.random() * 34,
    vx: (Math.random() - 0.5) * 10,
    swayAmp: 12 + Math.random() * 18,
    swayFreq: 0.6 + Math.random() * 0.9,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.45 + Math.random() * 0.5,
  };
}

function seedDrift(len: number, seedOffset: number, intensity = 1): Float32Array {
  const arr = new Float32Array(len);
  // Pick 2 or 3 gentle pillowy snow humps so every button reads like fluffy piled snow
  const lobes = 2 + (Math.round(seedOffset * 10) % 2);
  for (let i = 0; i < len; i += 1) {
    const t = len > 1 ? i / (len - 1) : 0.5;
    // Smooth rounded snowcap taper at both ends matching rounded-xl button shoulders
    const envelope = Math.pow(Math.sin(t * Math.PI), 0.58);
    // Soft upward convex billows (always rounded puffs, never flat or dipping into slits)
    const primaryHump = 0.62 + 0.38 * Math.abs(Math.sin(t * Math.PI * lobes + seedOffset * 0.35));
    const secondary = 0.08 * Math.sin(t * Math.PI * (lobes * 2) + seedOffset);
    const raw = envelope * (primaryHump + secondary) * 9.8 * intensity;
    arr[i] = Math.max(0, Math.min(MAX_SNOW_HEIGHT, raw));
  }
  return arr;
}

function smoothHeights(heights: Float32Array): void {
  const len = heights.length;
  if (len < 3) return;
  for (let i = 1; i < len - 1; i += 1) {
    const avg = (heights[i - 1] + heights[i] * 2 + heights[i + 1]) * 0.25;
    heights[i] = heights[i] * 0.85 + avg * 0.15;
  }
}

function drawButtonSnowCap(
  ctx: CanvasRenderingContext2D,
  state: ButtonSnowState,
  isDark: boolean
): void {
  const { rect, heights } = state;
  const len = heights.length;
  if (len < 2) return;

  let maxH = 0;
  for (let i = 0; i < len; i += 1) {
    if (heights[i] > maxH) maxH = heights[i];
  }
  if (maxH < 0.7) return;

  const padX = 6;
  const startX = rect.left + padX;
  const usableW = Math.max(1, rect.width - padX * 2);
  const stepX = usableW / (len - 1);
  // Sit flush on top of the button border so the snow billows UP above the button
  const baseY = rect.top + 1.5;

  ctx.save();
  ctx.beginPath();

  // Gentle flat-ish bottom edge clinging cleanly along the button top border with tiny rounded snow puffs
  ctx.moveTo(startX, baseY);
  const dripCount = Math.max(4, Math.round(usableW / 44));
  const dripStep = usableW / dripCount;
  for (let d = 0; d < dripCount; d += 1) {
    const x0 = startX + d * dripStep;
    const x1 = x0 + dripStep;
    const midX = (x0 + x1) * 0.5;
    const tMid = (midX - startX) / usableW;
    const activeAtMid = heights[Math.min(len - 1, Math.round(tMid * (len - 1)))] > 1.2;
    const droop = activeAtMid
      ? 1.4 + 1.5 * (0.5 + 0.5 * Math.sin(d * 2.1 + state.seedOffset))
      : 0.4;
    ctx.quadraticCurveTo(midX, baseY + droop, x1, baseY + 0.6);
  }

  // Smooth pillowy top contour curving upward above rect.top
  for (let i = len - 1; i >= 1; i -= 1) {
    const x1 = startX + i * stepX;
    const y1 = baseY - heights[i];
    const x0 = startX + (i - 1) * stepX;
    const y0 = baseY - heights[i - 1];
    const cx = (x1 + x0) * 0.5;
    const cy = (y1 + y0) * 0.5;
    ctx.quadraticCurveTo(x1, y1, cx, cy);
  }
  ctx.quadraticCurveTo(startX, baseY - heights[0], startX, baseY);
  ctx.closePath();

  // Soft contact shadow directly underneath the perched snow cap
  ctx.shadowColor = isDark
    ? 'rgba(0, 0, 0, 0.35)'
    : 'rgba(51, 65, 85, 0.14)';
  ctx.shadowBlur = 2.5;
  ctx.shadowOffsetY = 1.5;

  const grad = ctx.createLinearGradient(0, baseY - maxH - 1, 0, baseY + 3);
  if (isDark) {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.72, '#F1F5F9');
    grad.addColorStop(1, '#CBD8EB');
  } else {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.62, '#F0F6FD');
    grad.addColorStop(1, '#D2E2F5');
  }
  ctx.fillStyle = grad;
  ctx.fill();

  // Clear shadow before delicate frosty outline so snow pops cleanly against white cards too
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = isDark ? 0.55 : 0.85;
  ctx.strokeStyle = isDark
    ? 'rgba(226, 232, 240, 0.55)'
    : 'rgba(130, 158, 198, 0.56)';
  ctx.stroke();

  ctx.restore();
}

export function SnowEffect({ active, theme }: SnowEffectProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const buttonStates = new Map<HTMLElement, ButtonSnowState>();
    const flakes: Snowflake[] = [];
    const puffs: PuffParticle[] = [];

    if (!prefersReducedMotion) {
      for (let i = 0; i < TARGET_FLAKES; i += 1) {
        flakes.push(createFlake(width, height, false));
      }
    }

    const syncButtons = () => {
      const dialogOpen = Boolean(document.querySelector('[role="dialog"]'));
      if (dialogOpen) {
        buttonStates.clear();
        return;
      }

      const found = new Set<HTMLElement>();
      const candidates = document.querySelectorAll<HTMLElement>(
        'main button:not(:disabled), main label[for]'
      );

      candidates.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (
          rect.width < MIN_BTN_WIDTH ||
          rect.height < MIN_BTN_HEIGHT ||
          rect.bottom < 0 ||
          rect.top > height ||
          rect.right < 0 ||
          rect.left > width
        ) {
          return;
        }
        // Skip transparent text-only actions / links with no box background or border
        const style = window.getComputedStyle(el);
        const hasBg =
          style.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
          style.backgroundColor !== 'transparent';
        const hasBorder = parseFloat(style.borderTopWidth) >= 1;
        if (!hasBg && !hasBorder) return;

        found.add(el);
        const buckets = Math.max(8, Math.floor(rect.width / BUCKET_PX));
        const existing = buttonStates.get(el);
        if (existing && existing.heights.length === buckets) {
          existing.rect = rect;
        } else {
          const seedOffset = Math.random() * Math.PI * 2;
          buttonStates.set(el, {
            el,
            rect,
            heights: seedDrift(buckets, seedOffset, 0.92),
            seedOffset,
          });
        }
      });

      for (const el of buttonStates.keys()) {
        if (!found.has(el)) {
          buttonStates.delete(el);
        }
      }
    };

    const emitPuff = (x: number, y: number, count: number, spreadX = 90) => {
      if (prefersReducedMotion) return;
      for (let i = 0; i < count; i += 1) {
        if (puffs.length > 220) break;
        puffs.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y - Math.random() * 4,
          vx: (Math.random() - 0.5) * spreadX,
          vy: -35 - Math.random() * 68,
          r: 1.5 + Math.random() * 2.5,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
        });
      }
    };

    // Brush/shake snow off on click or pointer sweep over the top edge of any snow-capped button
    const handlePointerClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        'main button, main label[for]'
      );
      if (!target) return;
      const state = buttonStates.get(target);
      if (!state) return;

      const len = state.heights.length;
      for (let i = 0; i < len; i += 1) {
        if (state.heights[i] > 1.2 && Math.random() < 0.65) {
          const bx = state.rect.left + (i / (len - 1)) * state.rect.width;
          emitPuff(bx, state.rect.top + 1, 2, 110);
        }
        state.heights[i] *= 0.14;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      for (const state of buttonStates.values()) {
        const { rect, heights } = state;
        if (
          e.clientX >= rect.left - 8 &&
          e.clientX <= rect.right + 8 &&
          e.clientY >= rect.top - 16 &&
          e.clientY <= rect.top + 16
        ) {
          const t = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const centerIdx = Math.round(t * (heights.length - 1));
          for (let offset = -2; offset <= 2; offset += 1) {
            const idx = centerIdx + offset;
            if (idx >= 0 && idx < heights.length && heights[idx] > 1.5) {
              const drop = heights[idx] * (offset === 0 ? 0.55 : 0.3);
              heights[idx] = Math.max(0, heights[idx] - drop);
              if (Math.random() < 0.45) {
                emitPuff(
                  rect.left + (idx / (heights.length - 1)) * rect.width,
                  rect.top,
                  1,
                  70
                );
              }
            }
          }
        }
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('scroll', syncButtons, { passive: true, capture: true });
    document.addEventListener('click', handlePointerClick, true);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    syncButtons();
    let lastSync = performance.now();
    let lastTime = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (now - lastSync > 220) {
        syncButtons();
        lastSync = now;
      }

      const isDark = themeRef.current === 'dark';
      ctx.clearRect(0, 0, width, height);

      // Draw falling snowflakes
      if (!prefersReducedMotion) {
        for (let i = 0; i < flakes.length; i += 1) {
          const f = flakes[i];
          f.y += f.vy * dt;
          f.x += (f.vx + Math.sin(now * 0.001 * f.swayFreq + f.phase) * f.swayAmp) * dt;

          if (f.x < -12) f.x = width + 10;
          if (f.x > width + 12) f.x = -10;

          // Check collision with any button's top edge to accumulate snow
          let landed = false;
          for (const state of buttonStates.values()) {
            const { rect, heights } = state;
            if (f.x >= rect.left + 4 && f.x <= rect.right - 4) {
              const t = (f.x - rect.left) / rect.width;
              const idx = Math.max(
                0,
                Math.min(heights.length - 1, Math.round(t * (heights.length - 1)))
              );
              const surfaceY = rect.top + 2 - heights[idx];
              if (f.y >= surfaceY && f.y <= rect.top + 10 && f.vy > 0) {
                const edgeWeight = Math.sin(t * Math.PI);
                heights[idx] = Math.min(
                  MAX_SNOW_HEIGHT * (0.45 + 0.55 * edgeWeight),
                  heights[idx] + 0.52 + f.r * 0.14
                );
                if (idx > 0) heights[idx - 1] = Math.min(MAX_SNOW_HEIGHT, heights[idx - 1] + 0.2);
                if (idx < heights.length - 1) {
                  heights[idx + 1] = Math.min(MAX_SNOW_HEIGHT, heights[idx + 1] + 0.2);
                }
                smoothHeights(heights);
                landed = true;
                break;
              }
            }
          }

          if (landed || f.y > height + 12) {
            flakes[i] = createFlake(width, height, true);
            continue;
          }

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = isDark
            ? `rgba(241, 245, 249, ${f.alpha})`
            : `rgba(148, 178, 218, ${f.alpha * 0.72})`;
          ctx.fill();
        }
      }

      // Draw accumulated snow caps perched on top of every visible button
      for (const state of buttonStates.values()) {
        drawButtonSnowCap(ctx, state, isDark);
      }

      // Draw interactive burst puff particles when hovering/clicking buttons
      for (let i = puffs.length - 1; i >= 0; i -= 1) {
        const p = puffs[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          puffs.splice(i, 1);
          continue;
        }
        p.vy += 175 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const alpha = (1 - p.life / p.maxLife) * 0.9;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(255, 255, 255, ${alpha})`
          : `rgba(186, 210, 240, ${alpha})`;
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    if (prefersReducedMotion) {
      frame(performance.now());
    } else {
      rafId = window.requestAnimationFrame(frame);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', syncButtons, true);
      document.removeEventListener('click', handlePointerClick, true);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30"
    />
  );
}
