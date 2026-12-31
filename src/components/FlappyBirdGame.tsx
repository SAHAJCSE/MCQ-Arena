import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, WifiOff } from 'lucide-react';

interface FlappyBirdGameProps {
  offlineMode?: boolean;
  title?: string;
  onNextGame?: () => void;
  nextGameLabel?: string;
}

interface Pipe {
  x: number;
  gapY: number; // center of gap
  passed: boolean;
}

interface Cloud {
  x: number;
  y: number;
  w: number;
  speed: number;
}

interface FlappyState {
  phase: 'idle' | 'running' | 'gameover';
  logicalW: number;
  birdY: number;
  birdVy: number;
  wingPhase: number;
  idleTime: number;
  pipes: Pipe[];
  spawnTimer: number;
  score: number;
  hiScore: number;
  groundOffset: number;
  clouds: Cloud[];
}

const LOGICAL_H = 260;
const GROUND_H = 28;
const GROUND_Y = LOGICAL_H - GROUND_H;
const BIRD_RADIUS = 12;
const GRAVITY = 1040;
const FLAP_VELOCITY = -325;
const PIPE_W = 46;
const PIPE_GAP = 102;
const PIPE_SPEED = 148;
const HI_SCORE_KEY = 'mcq_arena_flappy_hi';

function loadHiScore(): number {
  try {
    const raw = window.localStorage.getItem(HI_SCORE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveHiScore(val: number): void {
  try {
    window.localStorage.setItem(HI_SCORE_KEY, String(Math.floor(val)));
  } catch {
    // Ignore storage failures
  }
}

function isDarkMode(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
}

function createInitialState(hiScore: number, logicalW = 360): FlappyState {
  return {
    phase: 'idle',
    logicalW,
    birdY: GROUND_Y * 0.46,
    birdVy: 0,
    wingPhase: 0,
    idleTime: 0,
    pipes: [],
    spawnTimer: 1.15,
    score: 0,
    hiScore,
    groundOffset: 0,
    clouds: [
      { x: 60, y: 42, w: 48, speed: 14 },
      { x: 220, y: 74, w: 60, speed: 10 },
      { x: 370, y: 36, w: 42, speed: 16 },
    ],
  };
}

function drawBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vy: number,
  wingPhase: number,
  bodyColor: string,
  accentColor: string,
  eyeBg: string
) {
  ctx.save();
  ctx.translate(x, y);
  const angle = Math.max(-0.45, Math.min(0.85, vy / 420));
  ctx.rotate(angle);

  // Body
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(0, 0, BIRD_RADIUS + 2, BIRD_RADIUS - 1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wing
  const wingOffset = Math.sin(wingPhase * 16) * 4;
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.ellipse(-4, 2 + wingOffset * 0.5, 7, 4.5, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Beak
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.moveTo(10, -2);
  ctx.lineTo(18, 2);
  ctx.lineTo(10, 5);
  ctx.closePath();
  ctx.fill();

  // Eye
  ctx.fillStyle = eyeBg;
  ctx.beginPath();
  ctx.arc(6, -4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(7, -4, 1.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPipe(
  ctx: CanvasRenderingContext2D,
  pipe: Pipe,
  pipeColor: string,
  capColor: string
) {
  const topH = Math.max(8, pipe.gapY - PIPE_GAP / 2);
  const botY = pipe.gapY + PIPE_GAP / 2;
  const botH = Math.max(8, GROUND_Y - botY);

  ctx.fillStyle = pipeColor;
  // Top shaft
  ctx.fillRect(pipe.x + 3, 0, PIPE_W - 6, Math.max(0, topH - 12));
  // Bottom shaft
  ctx.fillRect(pipe.x + 3, botY + 12, PIPE_W - 6, Math.max(0, botH - 12));

  // Caps
  ctx.fillStyle = capColor;
  ctx.fillRect(pipe.x, Math.max(0, topH - 12), PIPE_W, 12);
  ctx.fillRect(pipe.x, botY, PIPE_W, 12);
}

export function FlappyBirdGame({
  offlineMode = false,
  title,
  onNextGame,
  nextGameLabel = 'Dino Run',
}: FlappyBirdGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<FlappyState>(createInitialState(0, 360));
  const [phase, setPhase] = useState<'idle' | 'running' | 'gameover'>('idle');
  const [scoreDisplay, setScoreDisplay] = useState(0);
  const [hiDisplay, setHiDisplay] = useState(0);

  const triggerFlap = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'idle') {
      s.phase = 'running';
      s.birdVy = FLAP_VELOCITY;
      setPhase('running');
      return;
    }
    if (s.phase === 'gameover') {
      const next = createInitialState(s.hiScore, s.logicalW);
      next.phase = 'running';
      next.birdVy = FLAP_VELOCITY;
      stateRef.current = next;
      setScoreDisplay(0);
      setPhase('running');
      return;
    }
    s.birdVy = FLAP_VELOCITY;
  }, []);

  const handleRestart = useCallback(() => {
    const s = stateRef.current;
    const next = createInitialState(s.hiScore, s.logicalW);
    next.phase = 'running';
    stateRef.current = next;
    setScoreDisplay(0);
    setPhase('running');
  }, []);

  useEffect(() => {
    const initialHi = loadHiScore();
    stateRef.current = createInitialState(initialHi, 360);
    setHiDisplay(initialHi);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = rect.height / LOGICAL_H;
      const logicalW = Math.max(240, rect.width / scale);
      stateRef.current.logicalW = logicalW;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(canvas);

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        triggerFlap();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    let lastTime = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;
      const w = s.logicalW;
      const birdX = Math.max(66, Math.min(110, w * 0.24));

      // Update clouds gently
      for (const c of s.clouds) {
        c.x -= c.speed * dt;
        if (c.x + c.w < -10) {
          c.x = w + 18 + Math.random() * 40;
          c.y = 28 + Math.random() * 68;
        }
      }

      if (s.phase === 'idle') {
        s.idleTime += dt;
        s.wingPhase += dt * 0.7;
        s.birdY = GROUND_Y * 0.46 + Math.sin(s.idleTime * 3.4) * 7;
        s.groundOffset = (s.groundOffset + 42 * dt) % 32;
      } else if (s.phase === 'running') {
        s.wingPhase += dt;
        s.birdVy += GRAVITY * dt;
        s.birdY += s.birdVy * dt;
        s.groundOffset = (s.groundOffset + PIPE_SPEED * dt) % 32;

        // Spawn pipes
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const minCenter = 66;
          const maxCenter = GROUND_Y - 66;
          const gapY = minCenter + Math.random() * Math.max(20, maxCenter - minCenter);
          s.pipes.push({
            x: w + 18,
            gapY,
            passed: false,
          });
          s.spawnTimer = 1.65;
        }

        // Move pipes & check collisions
        let crashed = s.birdY + BIRD_RADIUS - 2 >= GROUND_Y || s.birdY - BIRD_RADIUS <= 0;

        for (let i = s.pipes.length - 1; i >= 0; i -= 1) {
          const p = s.pipes[i];
          p.x -= PIPE_SPEED * dt;

          if (!p.passed && p.x + PIPE_W < birdX) {
            p.passed = true;
            s.score += 1;
            setScoreDisplay(s.score);
          }

          if (p.x + PIPE_W < -20) {
            s.pipes.splice(i, 1);
            continue;
          }

          const hitX = birdX + BIRD_RADIUS - 4 > p.x && birdX - BIRD_RADIUS + 4 < p.x + PIPE_W;
          if (hitX) {
            const topEdge = p.gapY - PIPE_GAP / 2 + 3;
            const botEdge = p.gapY + PIPE_GAP / 2 - 3;
            if (s.birdY - BIRD_RADIUS + 3 < topEdge || s.birdY + BIRD_RADIUS - 3 > botEdge) {
              crashed = true;
            }
          }
        }

        if (crashed) {
          s.phase = 'gameover';
          if (s.score > s.hiScore) {
            s.hiScore = s.score;
            saveHiScore(s.hiScore);
            setHiDisplay(s.hiScore);
          }
          setPhase('gameover');
        }
      }

      // Render
      const dark = isDarkMode();
      const skyBg = dark ? '#0E0E14' : '#FAF8FF';
      const cloudCol = dark ? '#20202C' : '#E9E3FF';
      const pipeCol = dark ? '#7C3AED' : '#7C3AED';
      const capCol = dark ? '#A855F7' : '#5B21B6';
      const groundTop = dark ? '#3F3F46' : '#C4B5FD';
      const groundFill = dark ? '#181822' : '#EDE9FE';
      const stripeCol = dark ? '#272736' : '#DDD6FE';
      const birdCol = dark ? '#C4B5FD' : '#6D28D9';
      const wingCol = dark ? '#EDE9FE' : '#C4B5FD';

      ctx.fillStyle = skyBg;
      ctx.fillRect(0, 0, w, LOGICAL_H);

      // Clouds
      ctx.fillStyle = cloudCol;
      for (const c of s.clouds) {
        ctx.fillRect(c.x, c.y, c.w, 8);
        ctx.fillRect(c.x + 10, c.y - 6, c.w - 20, 7);
      }

      // Pipes
      for (const p of s.pipes) {
        drawPipe(ctx, p, pipeCol, capCol);
      }

      // Ground
      ctx.fillStyle = groundFill;
      ctx.fillRect(0, GROUND_Y, w, GROUND_H);
      ctx.fillStyle = stripeCol;
      for (let gx = -s.groundOffset; gx < w + 32; gx += 32) {
        ctx.fillRect(gx, GROUND_Y + 4, 14, GROUND_H - 4);
      }
      ctx.fillStyle = groundTop;
      ctx.fillRect(0, GROUND_Y, w, 3);

      // Bird
      drawBird(ctx, birdX, s.birdY, s.birdVy, s.wingPhase, birdCol, wingCol, '#FFFFFF');

      // Live score pill on canvas when running
      if (s.phase === 'running') {
        ctx.fillStyle = dark ? '#FFFFFF' : '#1E1B4B';
        ctx.font = '800 22px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(s.score), w / 2, 34);
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      ro.disconnect();
    };
  }, [triggerFlap]);

  return (
    <section
      aria-label="Flappy Bird mini game"
      className="rounded-2xl border border-[#E6DFFF] bg-white p-2.5 shadow-xs sm:p-4 dark:border-zinc-800 dark:bg-[#14141A]"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-center gap-2">
          {offlineMode && (
            <WifiOff className="h-4 w-4 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
          )}
          <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">
            {title ?? (offlineMode ? 'Offline — Flappy Bird' : 'Flappy Bird')}
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold tabular-nums">
            <span className="text-slate-400 dark:text-zinc-500">HI {hiDisplay}</span>
            <span className="text-[#6D28D9] dark:text-[#C4B5FD]">{scoreDisplay}</span>
          </div>
          {onNextGame && (
            <button
              type="button"
              onClick={onNextGame}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 text-[11px] font-bold text-[#6D28D9] transition-colors hover:bg-[#EDE9FE] dark:border-[#A855F7]/35 dark:bg-[#7C3AED]/20 dark:text-[#D8B4FE]"
            >
              Next: {nextGameLabel}
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-[#E6DFFF] bg-[#FAF8FF] dark:border-zinc-800 dark:bg-[#0E0E14]">
        <canvas
          ref={canvasRef}
          onClick={triggerFlap}
          onTouchStart={(e) => {
            e.preventDefault();
            triggerFlap();
          }}
          role="img"
          aria-label="Flappy Bird game canvas — tap or press Space to fly"
          className="block h-[280px] w-full cursor-pointer select-none touch-manipulation sm:h-[290px]"
        />

        {phase === 'idle' && (
          <div
            onClick={triggerFlap}
            className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center bg-white/20 text-center dark:bg-black/25"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerFlap();
              }}
              className="rounded-full bg-[#6D28D9] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#5B21B6] active:scale-[0.97] dark:bg-[#7C3AED]"
            >
              Tap or press Space to fly
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-white/60 backdrop-blur-[1.5px] dark:bg-black/55">
            <p className="font-mono text-sm font-bold tracking-widest text-slate-900 dark:text-white">
              GAME OVER · {scoreDisplay}
            </p>
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#6D28D9] px-5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#5B21B6] active:scale-[0.97] dark:bg-[#7C3AED]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Play again
            </button>
          </div>
        )}
      </div>

      <p className="mt-2 text-center text-[11px] font-medium text-slate-500 dark:text-zinc-400">
        Tap or <kbd className="rounded bg-[#F3EEFF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#5B21B6] dark:bg-zinc-800 dark:text-[#C4B5FD]">Space</kbd> / <kbd className="rounded bg-[#F3EEFF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#5B21B6] dark:bg-zinc-800 dark:text-[#C4B5FD]">↑</kbd> to flap
      </p>
    </section>
  );
}
