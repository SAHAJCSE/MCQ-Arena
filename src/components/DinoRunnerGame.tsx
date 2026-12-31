import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, WifiOff } from 'lucide-react';

interface DinoRunnerGameProps {
  offlineMode?: boolean;
  title?: string;
  onNextGame?: () => void;
  nextGameLabel?: string;
}

interface Obstacle {
  kind: 'cactus-sm' | 'cactus-lg' | 'cactus-pair' | 'bird';
  x: number;
  y: number;
  w: number;
  h: number;
  flapPhase: number;
}

interface Cloud {
  x: number;
  y: number;
  w: number;
  speed: number;
}

interface GameState {
  phase: 'idle' | 'running' | 'gameover';
  logicalW: number;
  dinoY: number;
  dinoVy: number;
  ducking: boolean;
  runFrame: number;
  speed: number;
  score: number;
  hiScore: number;
  groundOffset: number;
  spawnTimer: number;
  obstacles: Obstacle[];
  clouds: Cloud[];
  pebbles: number[];
}

const LOGICAL_H = 210;
const GROUND_Y = 174;
const DINO_X = 48;
const DINO_W = 40;
const DINO_H = 44;
const DINO_DUCK_H = 26;
const GRAVITY = 2050;
const JUMP_VELOCITY = -685;
const BASE_SPEED = 275;
const MAX_SPEED = 600;
const HI_SCORE_KEY = 'mcq_arena_dino_hi';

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

function createInitialState(hiScore: number, logicalW = 420): GameState {
  return {
    phase: 'idle',
    logicalW,
    dinoY: GROUND_Y - DINO_H,
    dinoVy: 0,
    ducking: false,
    runFrame: 0,
    speed: BASE_SPEED,
    score: 0,
    hiScore,
    groundOffset: 0,
    spawnTimer: 1.0,
    obstacles: [],
    clouds: [
      { x: 90, y: 46, w: 50, speed: 18 },
      { x: 250, y: 74, w: 62, speed: 14 },
      { x: 420, y: 38, w: 44, speed: 22 },
    ],
    pebbles: [28, 92, 165, 224, 310, 385, 452, 520, 595],
  };
}

function drawDino(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ducking: boolean,
  runFrame: number,
  onGround: boolean,
  dead: boolean,
  bodyColor: string,
  eyeColor: string
) {
  ctx.fillStyle = bodyColor;

  if (ducking && onGround && !dead) {
    ctx.fillRect(x, y + 6, 33, 13);
    ctx.fillRect(x + 26, y + 2, 20, 13);
    ctx.fillRect(x - 6, y + 9, 8, 6);
    const legA = Math.floor(runFrame * 10) % 2 === 0;
    ctx.fillRect(x + 6, y + 19, 6, legA ? 7 : 3);
    ctx.fillRect(x + 19, y + 19, 6, legA ? 3 : 7);
    ctx.fillStyle = eyeColor;
    ctx.fillRect(x + 34, y + 5, 3, 3);
    return;
  }

  // Head
  ctx.fillRect(x + 18, y, 20, 15);
  ctx.fillRect(x + 22, y + 15, 11, 3);
  ctx.clearRect(x + 31, y + 12, 7, 2);
  // Neck & torso
  ctx.fillRect(x + 13, y + 13, 13, 11);
  ctx.fillRect(x + 6, y + 20, 20, 15);
  // Tiny arm
  ctx.fillRect(x + 26, y + 23, 6, 3);
  ctx.fillRect(x + 30, y + 25, 2, 4);
  // Tail
  ctx.fillRect(x, y + 20, 8, 8);
  ctx.fillRect(x - 4, y + 15, 6, 7);
  // Legs
  const step = !onGround || dead ? -1 : Math.floor(runFrame * 10) % 2;
  if (step === 0) {
    ctx.fillRect(x + 9, y + 35, 6, 9);
    ctx.fillRect(x + 19, y + 35, 6, 5);
  } else if (step === 1) {
    ctx.fillRect(x + 9, y + 35, 6, 5);
    ctx.fillRect(x + 19, y + 35, 6, 9);
  } else {
    ctx.fillRect(x + 9, y + 35, 6, 9);
    ctx.fillRect(x + 19, y + 35, 6, 9);
  }

  // Eye
  ctx.fillStyle = eyeColor;
  if (dead) {
    ctx.fillRect(x + 23, y + 3, 5, 5);
    ctx.fillStyle = bodyColor;
    ctx.fillRect(x + 25, y + 5, 2, 2);
  } else {
    ctx.fillRect(x + 24, y + 4, 3.5, 3.5);
  }
}

function drawCactus(
  ctx: CanvasRenderingContext2D,
  obs: Obstacle,
  color: string
) {
  ctx.fillStyle = color;
  if (obs.kind === 'cactus-sm') {
    const cx = obs.x + 7;
    ctx.fillRect(cx, obs.y, 7, obs.h);
    ctx.fillRect(obs.x, obs.y + 9, 7, 4);
    ctx.fillRect(obs.x, obs.y + 4, 3.5, 9);
    ctx.fillRect(cx + 7, obs.y + 12, 6, 4);
    ctx.fillRect(cx + 9, obs.y + 7, 3.5, 9);
    return;
  }
  if (obs.kind === 'cactus-lg') {
    const cx = obs.x + 8;
    ctx.fillRect(cx, obs.y, 9, obs.h);
    ctx.fillRect(obs.x, obs.y + 13, 8, 4.5);
    ctx.fillRect(obs.x, obs.y + 4, 4.5, 13);
    ctx.fillRect(cx + 9, obs.y + 18, 8, 4.5);
    ctx.fillRect(cx + 12.5, obs.y + 8, 4.5, 14);
    return;
  }
  ctx.fillRect(obs.x + 6, obs.y + 4, 7, obs.h - 4);
  ctx.fillRect(obs.x, obs.y + 13, 6, 3.5);
  ctx.fillRect(obs.x, obs.y + 8, 3.5, 8);
  ctx.fillRect(obs.x + 21, obs.y, 8, obs.h);
  ctx.fillRect(obs.x + 15, obs.y + 11, 6, 3.5);
  ctx.fillRect(obs.x + 15, obs.y + 6, 3.5, 8);
  ctx.fillRect(obs.x + 29, obs.y + 13, 6, 3.5);
  ctx.fillRect(obs.x + 31.5, obs.y + 8, 3.5, 8);
}

function drawBird(ctx: CanvasRenderingContext2D, obs: Obstacle, color: string) {
  ctx.fillStyle = color;
  const wingUp = Math.floor(obs.flapPhase * 7) % 2 === 0;
  ctx.fillRect(obs.x + 6, obs.y + 9, 24, 7);
  ctx.fillRect(obs.x, obs.y + 11, 9, 3.5);
  ctx.fillRect(obs.x + 6, obs.y + 5, 9, 5);
  if (wingUp) {
    ctx.fillRect(obs.x + 13, obs.y, 13, 9);
    ctx.fillRect(obs.x + 16, obs.y - 3, 7, 4);
  } else {
    ctx.fillRect(obs.x + 13, obs.y + 16, 13, 8);
  }
}

export function DinoRunnerGame({
  offlineMode = false,
  title,
  onNextGame,
  nextGameLabel = 'Flappy Bird',
}: DinoRunnerGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameState>(createInitialState(0, 420));
  const [phase, setPhase] = useState<'idle' | 'running' | 'gameover'>('idle');
  const [scoreDisplay, setScoreDisplay] = useState(0);
  const [hiDisplay, setHiDisplay] = useState(0);

  const triggerJump = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'idle') {
      s.phase = 'running';
      s.dinoVy = JUMP_VELOCITY;
      s.ducking = false;
      setPhase('running');
      return;
    }
    if (s.phase === 'gameover') {
      const next = createInitialState(s.hiScore, s.logicalW);
      next.phase = 'running';
      next.dinoVy = JUMP_VELOCITY;
      stateRef.current = next;
      setScoreDisplay(0);
      setPhase('running');
      return;
    }
    const groundTop = GROUND_Y - DINO_H;
    if (s.dinoY >= groundTop - 2) {
      s.dinoVy = JUMP_VELOCITY;
      s.ducking = false;
    }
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
    stateRef.current = createInitialState(initialHi, 420);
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
      const logicalW = Math.max(260, rect.width / scale);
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
        triggerJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        stateRef.current.ducking = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        stateRef.current.ducking = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastTime = performance.now();
    let rafId = 0;
    let lastReportedScore = -1;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;
      const w = s.logicalW;

      if (s.phase === 'running') {
        s.speed = Math.min(MAX_SPEED, BASE_SPEED + s.score * 0.42);
        s.score += dt * 10 * (s.speed / BASE_SPEED);
        s.runFrame += dt * (s.speed / BASE_SPEED);
        s.groundOffset = (s.groundOffset + s.speed * dt) % 640;

        const floorY = s.ducking ? GROUND_Y - DINO_DUCK_H : GROUND_Y - DINO_H;
        if (s.dinoY < floorY || s.dinoVy < 0) {
          const grav = s.ducking ? GRAVITY * 1.9 : GRAVITY;
          s.dinoVy += grav * dt;
          s.dinoY += s.dinoVy * dt;
          if (s.dinoY >= floorY) {
            s.dinoY = floorY;
            s.dinoVy = 0;
          }
        } else {
          s.dinoY = floorY;
        }

        for (const c of s.clouds) {
          c.x -= c.speed * dt;
          if (c.x + c.w < -10) {
            c.x = w + 20 + Math.random() * 50;
            c.y = 28 + Math.random() * 52;
          }
        }

        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const r = Math.random();
          if (s.score > 140 && r < 0.24) {
            const birdY = Math.random() < 0.55 ? GROUND_Y - 40 : GROUND_Y - 68;
            s.obstacles.push({
              kind: 'bird',
              x: w + 16,
              y: birdY,
              w: 36,
              h: 22,
              flapPhase: 0,
            });
          } else if (r < 0.45) {
            s.obstacles.push({
              kind: 'cactus-sm',
              x: w + 12,
              y: GROUND_Y - 32,
              w: 21,
              h: 32,
              flapPhase: 0,
            });
          } else if (r < 0.78) {
            s.obstacles.push({
              kind: 'cactus-lg',
              x: w + 12,
              y: GROUND_Y - 43,
              w: 26,
              h: 43,
              flapPhase: 0,
            });
          } else {
            s.obstacles.push({
              kind: 'cactus-pair',
              x: w + 12,
              y: GROUND_Y - 36,
              w: 36,
              h: 36,
              flapPhase: 0,
            });
          }
          const minGap = Math.max(0.75, 1.38 - s.speed / 1200);
          s.spawnTimer = minGap + Math.random() * 0.75;
        }

        const dinoH = s.ducking && s.dinoY >= GROUND_Y - DINO_DUCK_H - 1 ? DINO_DUCK_H : DINO_H;
        const dinoW = s.ducking ? 42 : DINO_W - 8;
        const dx1 = DINO_X + 6;
        const dy1 = s.dinoY + 5;
        const dx2 = DINO_X + dinoW;
        const dy2 = s.dinoY + dinoH - 3;

        for (let i = s.obstacles.length - 1; i >= 0; i -= 1) {
          const obs = s.obstacles[i];
          obs.x -= s.speed * dt;
          obs.flapPhase += dt;
          if (obs.x + obs.w < -24) {
            s.obstacles.splice(i, 1);
            continue;
          }
          const ox1 = obs.x + 3;
          const oy1 = obs.y + 3;
          const ox2 = obs.x + obs.w - 3;
          const oy2 = obs.y + obs.h - 2;
          if (dx1 < ox2 && dx2 > ox1 && dy1 < oy2 && dy2 > oy1) {
            s.phase = 'gameover';
            if (Math.floor(s.score) > s.hiScore) {
              s.hiScore = Math.floor(s.score);
              saveHiScore(s.hiScore);
              setHiDisplay(s.hiScore);
            }
            setPhase('gameover');
            break;
          }
        }

        const intScore = Math.floor(s.score);
        if (intScore !== lastReportedScore) {
          lastReportedScore = intScore;
          setScoreDisplay(intScore);
        }
      }

      // Render scene
      const dark = isDarkMode();
      const bg = dark ? '#0E0E14' : '#FAF8FF';
      const groundCol = dark ? '#3F3F46' : '#C4B5FD';
      const cloudCol = dark ? '#23232E' : '#E9E3FF';
      const dinoCol = dark ? '#C4B5FD' : '#5B21B6';
      const obstacleCol = dark ? '#E4E4E7' : '#4C1D95';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, LOGICAL_H);

      ctx.fillStyle = cloudCol;
      for (const c of s.clouds) {
        ctx.fillRect(c.x, c.y, c.w, 7);
        ctx.fillRect(c.x + 9, c.y - 6, c.w - 18, 7);
      }

      ctx.fillStyle = groundCol;
      ctx.fillRect(0, GROUND_Y, w, 2.5);
      for (const px of s.pebbles) {
        const span = Math.max(640, w + 40);
        const x = ((px - s.groundOffset) % span + span) % span;
        if (x > w + 10) continue;
        ctx.fillRect(x, GROUND_Y + 7, 9, 2.5);
        ctx.fillRect((x + 18) % span, GROUND_Y + 13, 4.5, 2.5);
      }

      for (const obs of s.obstacles) {
        if (obs.kind === 'bird') {
          drawBird(ctx, obs, obstacleCol);
        } else {
          drawCactus(ctx, obs, obstacleCol);
        }
      }

      const onGround =
        s.dinoY >= (s.ducking ? GROUND_Y - DINO_DUCK_H : GROUND_Y - DINO_H) - 2;
      drawDino(
        ctx,
        DINO_X,
        s.dinoY,
        s.ducking,
        s.runFrame,
        onGround,
        s.phase === 'gameover',
        dinoCol,
        bg
      );

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      ro.disconnect();
    };
  }, [triggerJump]);

  return (
    <section
      aria-label="Dino runner mini game"
      className="rounded-2xl border border-[#E6DFFF] bg-white p-2.5 shadow-xs sm:p-4 dark:border-zinc-800 dark:bg-[#14141A]"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-center gap-2">
          {offlineMode && (
            <WifiOff className="h-4 w-4 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
          )}
          <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">
            {title ?? (offlineMode ? 'Offline — Dino Run' : 'Dino Run')}
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold tabular-nums">
            <span className="text-slate-400 dark:text-zinc-500">
              HI {String(hiDisplay).padStart(5, '0')}
            </span>
            <span className="text-[#6D28D9] dark:text-[#C4B5FD]">
              {String(scoreDisplay).padStart(5, '0')}
            </span>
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
          onClick={triggerJump}
          onTouchStart={(e) => {
            e.preventDefault();
            triggerJump();
          }}
          role="img"
          aria-label="Dino Runner game canvas — press Space or tap to jump over obstacles"
          className="block h-[240px] w-full cursor-pointer select-none touch-manipulation sm:h-[230px]"
        />

        {phase === 'idle' && (
          <div
            onClick={triggerJump}
            className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center bg-white/25 text-center transition-opacity hover:bg-white/15 dark:bg-black/25"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerJump();
              }}
              className="rounded-full bg-[#6D28D9] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#5B21B6] active:scale-[0.97] dark:bg-[#7C3AED]"
            >
              Tap or press Space to jump
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-white/60 backdrop-blur-[1.5px] dark:bg-black/55">
            <p className="font-mono text-sm font-bold tracking-widest text-slate-900 dark:text-white">
              GAME OVER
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
        Tap or <kbd className="rounded bg-[#F3EEFF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#5B21B6] dark:bg-zinc-800 dark:text-[#C4B5FD]">Space</kbd> / <kbd className="rounded bg-[#F3EEFF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#5B21B6] dark:bg-zinc-800 dark:text-[#C4B5FD]">↑</kbd> to jump · <kbd className="rounded bg-[#F3EEFF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#5B21B6] dark:bg-zinc-800 dark:text-[#C4B5FD]">↓</kbd> to duck
      </p>
    </section>
  );
}
