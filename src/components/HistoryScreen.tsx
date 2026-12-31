import { Play, RotateCcw, Share2, Trash2, Trophy } from 'lucide-react';
import type { ExamAttempt } from '../types';
import { formatScore } from '../lib/examEngine';

interface HistoryScreenProps {
  attempts: ExamAttempt[];
  onViewResult: (attemptId: string) => void;
  onResumeAttempt: (attemptId: string) => void;
  onRetakeExam: (examId: string) => void;
  onChallengeExam: (examId: string) => void;
  onOpenChallengeRoom: (challengeCode: string) => void;
  onDeleteAttempt: (attemptId: string) => void;
  onGoHome: () => void;
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function HistoryScreen({
  attempts,
  onViewResult,
  onResumeAttempt,
  onRetakeExam,
  onChallengeExam,
  onOpenChallengeRoom,
  onDeleteAttempt,
  onGoHome,
}: HistoryScreenProps) {
  const sorted = [...attempts].sort((a, b) =>
    (b.submittedAt ?? b.startedAt).localeCompare(a.submittedAt ?? a.startedAt)
  );

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
      <div className="border-b border-slate-200 pb-4 dark:border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
          Exam history
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
          No login required · All exam records are saved locally on your device and work offline.
        </p>
      </div>

      {sorted.length === 0 ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-[#13131A]">
          <p className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            No attempts yet
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-zinc-400">
            Upload a PDF to start your first exam.
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#7C3AED] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
          >
            Upload PDF
          </button>
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {sorted.map((attempt) => {
            const isComplete = attempt.status === 'completed' && attempt.result;
            return (
              <li
                key={attempt.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-[#13131A]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                    <span>{formatDate(attempt.submittedAt ?? attempt.startedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        isComplete
                          ? 'font-medium text-[#7C3AED] dark:text-[#C4B5FD]'
                          : 'font-medium text-[#2563EB] dark:text-[#60A5FA]'
                      }
                    >
                      {isComplete ? 'Completed' : 'In progress'}
                    </span>
                  </div>
                  <h2 className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-zinc-100">
                    {attempt.examTitle}
                  </h2>
                  {isComplete && attempt.result && (
                    <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-zinc-400">
                      Score{' '}
                      <span className="font-mono font-semibold text-[#7C3AED] dark:text-[#C4B5FD]">
                        {formatScore(attempt.result.obtainedMarks)} /{' '}
                        {formatScore(attempt.result.totalMarks)}
                      </span>{' '}
                      · {formatScore(attempt.result.percentage)}%
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {isComplete ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onViewResult(attempt.id)}
                        className="min-h-[36px] rounded-lg border border-[#BFDBFE] bg-blue-50 px-3 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-[#60A5FA] dark:hover:bg-blue-950/80"
                      >
                        Result
                      </button>
                      {attempt.challengeCode ? (
                        <button
                          type="button"
                          onClick={() => onOpenChallengeRoom(attempt.challengeCode!)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#DDD6FE] bg-violet-50 px-2.5 text-xs font-semibold text-[#7C3AED] transition-colors hover:bg-violet-100 dark:border-[#A855F7]/35 dark:bg-violet-950/50 dark:text-[#C4B5FD]"
                        >
                          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                          Board
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Challenge friends on ${attempt.examTitle}`}
                          title="Challenge friends"
                          onClick={() => onChallengeExam(attempt.examId)}
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-violet-50 hover:text-[#7C3AED] dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200 dark:hover:bg-zinc-900"
                        >
                          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRetakeExam(attempt.examId)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200 dark:hover:bg-zinc-900"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Retake
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onResumeAttempt(attempt.id)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Resume
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Delete attempt for ${attempt.examTitle}`}
                    onClick={() => onDeleteAttempt(attempt.id)}
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-[#2563EB] dark:text-zinc-400 dark:hover:bg-blue-950/40 dark:hover:text-[#60A5FA]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
