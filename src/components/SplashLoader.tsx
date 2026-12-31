import { useEffect, useRef, useState } from 'react';

interface SplashLoaderProps {
  onFinish: () => void;
}

const COUNT_DURATION_MS = 1250;
const HOLD_AT_100_MS = 140;
const MORPH_DURATION_MS = 640;

export function SplashLoader({ onFinish }: SplashLoaderProps) {
  const [count, setCount] = useState(1);
  const [phase, setPhase] = useState<'loading' | 'morphing'>('loading');
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const titleRef = useRef<HTMLDivElement | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let holdTimer: number | undefined;
    let doneTimer: number | undefined;
    let cancelled = false;

    const startTime = performance.now();
    const duration = prefersReduced ? 350 : COUNT_DURATION_MS;

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTime;
      const linearT = Math.min(1, elapsed / duration);
      // Smooth ease-out curve so 1 -> 100 feels brisk and deliberate
      const eased = 1 - Math.pow(1 - linearT, 2.2);
      const nextCount = Math.max(1, Math.min(100, Math.round(1 + eased * 99)));
      setCount(nextCount);

      if (linearT < 1) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      setCount(100);
      holdTimer = window.setTimeout(() => {
        if (cancelled) return;
        const sourceEl = titleRef.current;
        const targetEl = document.querySelector<HTMLElement>('[data-home-hero-title]');

        if (sourceEl && targetEl && !prefersReduced) {
          const sr = sourceEl.getBoundingClientRect();
          const tr = targetEl.getBoundingClientRect();
          setOffset({
            x: tr.left + tr.width / 2 - (sr.left + sr.width / 2),
            y: tr.top + tr.height / 2 - (sr.top + sr.height / 2),
          });
        }

        setPhase('morphing');

        doneTimer = window.setTimeout(() => {
          if (!cancelled) onFinishRef.current();
        }, prefersReduced ? 220 : MORPH_DURATION_MS);
      }, prefersReduced ? 60 : HOLD_AT_100_MS);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (holdTimer !== undefined) window.clearTimeout(holdTimer);
      if (doneTimer !== undefined) window.clearTimeout(doneTimer);
    };
  }, []);

  const isMorphing = phase === 'morphing';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Loading MCQ Arena ${count} percent`}
      className={`fixed inset-0 z-[100] flex items-center justify-center ${
        isMorphing ? 'pointer-events-none' : ''
      }`}
    >
      {/* Clean white full-screen backdrop that fades away as the title moves into place */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-white transition-opacity duration-500 ease-out dark:bg-[#0B0B0F] ${
          isMorphing ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* Centered MCQ Arena text — exact same typography & colors as HomeScreen h1 */}
      <div className="relative z-10 flex flex-col items-center">
        <div
          ref={titleRef}
          style={{
            transform: isMorphing
              ? `translate3d(${offset.x}px, ${offset.y}px, 0)`
              : 'translate3d(0, 0, 0)',
            transition: isMorphing
              ? `transform ${MORPH_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
              : 'none',
          }}
          className="font-display select-none text-[36px] font-extrabold leading-[1.08] tracking-tight text-slate-950 will-change-transform sm:text-[42px] dark:text-white"
        >
          MCQ <span className="text-[#6D28D9] dark:text-[#A855F7]">Arena</span>
        </div>

        {/* Thin loading bar + 1 to 100 counter directly below */}
        <div
          className={`mt-5 flex w-48 flex-col items-center gap-2 transition-all duration-200 ease-out sm:w-56 ${
            isMorphing ? 'translate-y-1 opacity-0' : 'opacity-100'
          }`}
        >
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#EDE9FE] dark:bg-zinc-800">
            <div
              className="h-full origin-left rounded-full bg-[#6D28D9] dark:bg-[#A855F7]"
              style={{
                transform: `scaleX(${Math.max(0.01, count / 100)})`,
              }}
            />
          </div>
          <span className="font-mono text-[11px] font-semibold tracking-wider text-slate-500 tabular-nums dark:text-zinc-400">
            {count}
          </span>
        </div>
      </div>
    </div>
  );
}
