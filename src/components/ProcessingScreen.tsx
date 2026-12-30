import { AlertCircle, ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import type { ActiveExtractionState } from '../types';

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
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-7 dark:border-zinc-800 dark:bg-[#14141A]">
        {!state.error ? (
          <>
            <div className="flex items-center gap-3">
              <Loader2
                className="h-5 w-5 animate-spin text-[#7C3AED] dark:text-[#A855F7]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h1 className="text-base font-bold text-slate-900 dark:text-white">
                  Converting file
                </h1>
                <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                  {state.fileName}
                </p>
              </div>
            </div>

            <div
              role="progressbar"
              aria-valuenow={Math.round(state.progress)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800"
            >
              <div
                className="h-full origin-left rounded-full bg-[#7C3AED] transition-transform duration-300 ease-out dark:bg-[#A855F7]"
                style={{
                  transform: `scaleX(${Math.max(0.08, Math.min(1, state.progress / 100))})`,
                }}
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between text-xs tabular-nums">
              <span className="text-slate-600 dark:text-zinc-400">{state.stageLabel}</span>
              <span className="font-mono font-medium text-[#7C3AED] dark:text-[#C084FC]">
                {Math.round(state.progress)}%
              </span>
            </div>
          </>
        ) : (
          <>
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
              className="mt-4 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-sm leading-relaxed text-[#1E3A8A] dark:border-[#3B82F6]/30 dark:bg-[#3B82F6]/10 dark:text-[#BFDBFE]"
            >
              {state.error}
            </p>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              {canFallbackOffline && (
                <button
                  type="button"
                  onClick={onFallbackOffline}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-lg bg-[#7C3AED] px-4 text-sm font-semibold text-white hover:bg-[#6D28D9] dark:bg-[#9333EA]"
                >
                  Use local parser
                </button>
              )}
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-[#2563EB] hover:bg-[#EFF6FF] dark:border-zinc-700 dark:bg-transparent dark:text-[#60A5FA] dark:hover:bg-[#3B82F6]/10"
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
          </>
        )}
      </div>
    </main>
  );
}
