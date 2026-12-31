import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import type { ExamAttempt } from '../types';

interface ConfirmSubmitScreenProps {
  attempt: ExamAttempt;
  onConfirmSubmit: () => void;
  onReturnToExam: () => void;
}

export function ConfirmSubmitScreen({
  attempt,
  onConfirmSubmit,
  onReturnToExam,
}: ConfirmSubmitScreenProps) {
  const total = attempt.questionIds.length;
  const submitted = attempt.answers.filter(
    (a) => a.isSubmitted && a.selectedOptionIds.length > 0
  ).length;
  const unattempted = total - submitted;

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7 dark:border-zinc-800 dark:bg-[#13131A]">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-[#7C3AED] dark:border-violet-900/60 dark:bg-violet-950/50 dark:text-[#C4B5FD]">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
          Submit exam?
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">{attempt.examTitle}</p>

        <dl className="mt-6 grid grid-cols-3 gap-3 border-y border-slate-200/80 py-5 text-center dark:border-zinc-800">
          <div>
            <dt className="text-xs text-slate-500 dark:text-zinc-400">Total</dt>
            <dd className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-zinc-100">
              {total}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-zinc-400">Submitted</dt>
            <dd className="mt-1 font-mono text-2xl font-bold text-[#7C3AED] tabular-nums dark:text-[#C4B5FD]">
              {submitted}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-zinc-400">Skipped</dt>
            <dd className="mt-1 font-mono text-2xl font-bold text-[#2563EB] tabular-nums dark:text-[#60A5FA]">
              {unattempted}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onReturnToExam}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 active:scale-[0.99] dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200 dark:hover:bg-zinc-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>
          <button
            type="button"
            onClick={onConfirmSubmit}
            className="inline-flex min-h-[44px] flex-[1.5] items-center justify-center rounded-lg bg-[#7C3AED] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] active:scale-[0.99] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
          >
            View score
          </button>
        </div>
      </div>
    </main>
  );
}
