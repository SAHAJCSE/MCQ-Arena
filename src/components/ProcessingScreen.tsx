import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Check, Loader2, RefreshCw } from 'lucide-react';
import type { ActiveExtractionState } from '../types';
import { MiniGameArcade } from './MiniGameArcade';

interface ProcessingScreenProps {
  state: ActiveExtractionState;
  canFallbackOffline: boolean;
  onRetry: () => void;
  onFallbackOffline: () => void;
  onBackHome: () => void;
}

export function ProcessingScreen({
  state,
  canFallbackOffline,
  onRetry,
  onFallbackOffline,
  onBackHome,
}: ProcessingScreenProps) {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (state.error) return;
    setElapsedSec(0);
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.fileName, state.error]);

  const progressPct = Math.round(Math.max(0, Math.min(100, state.progress)));
  const stepIndex = progressPct >= 75 ? 2 : progressPct >= 40 ? 1 : 0;
  const steps = ['Reading file', 'Separating MCQs', 'Hiding answers'];

  if (state.error) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-2.5 py-8 sm:px-6">
        <div className="rounded-2xl border border-[#E6DFFF] bg-white p-6 shadow-xs sm:p-7 dark:border-zinc-800 dark:bg-[#14141A]">
          <div className="flex items-center gap-2.5 text-[#2563EB] dark:text-[#60A5FA]">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h1 className="text-base font-bold text-slate-900 dark:text-white">
              Could not convert
            </h1>
          </div>
          <p className="mt-1 truncate text-xs text-slate-500 dark:text-zinc-400">
            {state.fileName}
          </p>
          <p
            role="alert"
            className="mt-4 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-sm leading-relaxed text-[#1E3A8A] dark:border-[#3B82F6]/35 dark:bg-[#3B82F6]/15 dark:text-[#BFDBFE]"
          >
            {state.error}
          </p>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            {canFallbackOffline && (
              <button
                type="button"
                onClick={onFallbackOffline}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#6D28D9] px-4 text-sm font-semibold text-white hover:bg-[#5B21B6] dark:bg-[#7C3AED]"
              >
                Use local parser
              </button>
            )}
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-white px-4 text-sm font-semibold text-[#2563EB] hover:bg-[#EFF6FF] dark:border-[#3B82F6]/40 dark:bg-[#0B0B0F] dark:text-[#60A5FA] dark:hover:bg-[#3B82F6]/15"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to upload
          </button>
        </div>

        <MiniGameArcade
          offlineMode={!navigator.onLine}
          dinoTitle={!navigator.onLine ? 'No internet — Dino Run' : 'Dino Run'}
          flappyTitle={!navigator.onLine ? 'No internet — Flappy Bird' : 'Flappy Bird'}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-2.5 py-6 sm:px-6 sm:py-8">
      <div className="space-y-4">
        {/* Progress card */}
        <section
          aria-label="Conversion progress"
          className="rounded-2xl border border-[#E6DFFF] bg-white p-5 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-[#14141A]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Loader2
                className="h-5 w-5 shrink-0 animate-spin text-[#6D28D9] dark:text-[#A855F7]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h1 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                  Converting your file
                </h1>
                <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                  {state.fileName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs tabular-nums">
              <span className="font-mono text-slate-500 dark:text-zinc-400">
                {elapsedSec}s
              </span>
              <button
                type="button"
                onClick={onBackHome}
                className="font-semibold text-slate-600 transition-colors hover:text-[#6D28D9] dark:text-zinc-300 dark:hover:text-[#C4B5FD]"
              >
                Cancel
              </button>
            </div>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="relative mt-5 h-2.5 w-full overflow-hidden rounded-full bg-[#EDE9FE] dark:bg-zinc-800"
          >
            <div
              className="relative h-full origin-left overflow-hidden rounded-full bg-[#6D28D9] transition-transform duration-300 ease-out dark:bg-[#A855F7]"
              style={{
                transform: `scaleX(${Math.max(0.08, progressPct / 100)})`,
              }}
            >
              <span
                aria-hidden="true"
                className="animate-loader-shimmer absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent"
              />
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 text-xs tabular-nums">
            <span className="text-slate-600 dark:text-zinc-300">{state.stageLabel}</span>
            <span className="font-mono font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
              {progressPct}%
            </span>
          </div>

          <ol className="mt-4 grid grid-cols-3 gap-2">
            {steps.map((label, idx) => {
              const done = idx < stepIndex;
              const active = idx === stepIndex;
              return (
                <li
                  key={label}
                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                    done
                      ? 'border-[#DDD6FE] bg-[#F3EEFF] text-[#6D28D9] dark:border-violet-900/60 dark:bg-violet-950/60 dark:text-[#C4B5FD]'
                      : active
                        ? 'border-[#BFDBFE] bg-blue-50 text-[#2563EB] dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-[#60A5FA]'
                        : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-zinc-800 dark:bg-[#0B0B0F] dark:text-zinc-500'
                  }`}
                >
                  {done ? (
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <span className="font-mono text-[10px]">{idx + 1}.</span>
                  )}
                  <span className="truncate">{label}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Playable mini-games (Dino Run + Flappy Bird) below the loader */}
        <MiniGameArcade
          dinoTitle="Play Dino while we extract"
          flappyTitle="Play Flappy Bird while we extract"
        />
      </div>
    </main>
  );
}
