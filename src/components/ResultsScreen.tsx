import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  Home,
  Loader2,
  MinusCircle,
  RotateCcw,
  Share2,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { ExamAttempt, Question } from '../types';
import type { ThemeMode } from '../lib/storage';
import { formatScore } from '../lib/examEngine';
import { ExportResultModal } from './ExportResultModal';

interface ResultsScreenProps {
  attempt: ExamAttempt;
  questionsById?: Map<string, Question>;
  theme?: ThemeMode;
  defaultParticipantName?: string;
  creatingChallenge?: boolean;
  challengeSyncState?: 'idle' | 'saving' | 'saved' | 'error';
  onReviewAnswers: () => void;
  onRetakeExam: () => void;
  onRetryIncorrect: () => void;
  onChallengeFriends: () => void;
  onViewLeaderboard?: (challengeCode: string) => void;
  onReturnHome: () => void;
}

export function ResultsScreen({
  attempt,
  questionsById,
  theme = 'light',
  defaultParticipantName,
  creatingChallenge = false,
  challengeSyncState = 'idle',
  onReviewAnswers,
  onRetakeExam,
  onRetryIncorrect,
  onChallengeFriends,
  onViewLeaderboard,
  onReturnHome,
}: ResultsScreenProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const result = attempt.result;
  if (!result) return null;

  const hasIncorrectOrSkipped = result.incorrectCount + result.unattemptedCount > 0;
  const isChallengeAttempt = Boolean(attempt.challengeCode);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7 dark:border-zinc-800 dark:bg-[#13131A]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                {isChallengeAttempt ? 'Challenge result' : 'Exam result'}
              </p>
              {attempt.challengeCode && (
                <span className="font-mono text-[11px] font-bold tracking-wider text-[#7C3AED] dark:text-[#C4B5FD]">
                  · {attempt.challengeCode}
                </span>
              )}
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              {attempt.examTitle}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold whitespace-nowrap text-emerald-700 transition-colors hover:bg-emerald-100 active:scale-[0.98] dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Export</span>
          </button>
        </div>

        {isChallengeAttempt && challengeSyncState !== 'idle' && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300">
            {challengeSyncState === 'saving' && (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7C3AED]" aria-hidden="true" />
                Posting score to leaderboard...
              </>
            )}
            {challengeSyncState === 'saved' && (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#C4B5FD]" aria-hidden="true" />
                Official score posted to live leaderboard
              </>
            )}
            {challengeSyncState === 'error' && (
              <span className="text-[#2563EB] dark:text-[#60A5FA]">
                Could not sync to leaderboard — check your connection.
              </span>
            )}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-5 border-y border-slate-200 py-6 sm:flex-row sm:items-end sm:justify-between dark:border-zinc-800">
          <div>
            <p className="text-xs text-slate-500 dark:text-zinc-400">Total score</p>
            <p className="mt-1 font-mono text-5xl font-bold tracking-tight text-[#10B981] tabular-nums dark:text-[#34D399]">
              {formatScore(result.obtainedMarks)}
              <span className="text-2xl font-normal text-slate-400 dark:text-zinc-500">
                {' '}
                / {formatScore(result.totalMarks)}
              </span>
            </p>
          </div>
          <div className="flex gap-7">
            <div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">Percentage</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-zinc-100">
                {formatScore(result.percentage)}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">Accuracy</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#10B981] tabular-nums dark:text-[#34D399]">
                {formatScore(result.accuracy)}%
              </p>
            </div>
          </div>
        </div>

        <div className="mt-2 h-0.5 w-full bg-gradient-to-r from-[#10B981] via-[#7C3AED] to-[#F43F5E]" />

        <dl className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/35">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Correct
            </dt>
            <dd className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
              {result.correctCount}
            </dd>
          </div>

          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/35">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              Incorrect
            </dt>
            <dd className="mt-1.5 font-mono text-2xl font-bold text-rose-700 tabular-nums dark:text-rose-300">
              {result.incorrectCount}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-zinc-800 dark:bg-[#0B0B0F]">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400">
              <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Skipped
            </dt>
            <dd className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-zinc-100">
              {result.unattemptedCount}
            </dd>
          </div>
        </dl>

        <p className="mt-4 text-xs text-slate-500 tabular-nums dark:text-zinc-400">
          +{formatScore(attempt.configSnapshot.positiveMarks)} correct · -
          {formatScore(attempt.configSnapshot.negativeMarks)} incorrect · 0 skipped
        </p>

        {isChallengeAttempt && attempt.challengeCode && onViewLeaderboard && (
          <button
            type="button"
            onClick={() => onViewLeaderboard(attempt.challengeCode!)}
            className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] active:scale-[0.99] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
          >
            <Trophy className="h-4 w-4" aria-hidden="true" />
            View live leaderboard
          </button>
        )}

        <div className={`${isChallengeAttempt ? 'mt-3' : 'mt-6'} grid grid-cols-1 gap-3 sm:grid-cols-2`}>
          <button
            type="button"
            onClick={onReviewAnswers}
            className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors active:scale-[0.99] ${
              isChallengeAttempt
                ? 'border border-slate-200 bg-white text-slate-900 hover:bg-slate-50 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-100 dark:hover:bg-zinc-900'
                : 'bg-[#7C3AED] text-white hover:bg-[#6D28D9] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]'
            }`}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            Review answers
          </button>
          {isChallengeAttempt ? (
            <button
              type="button"
              onClick={onRetakeExam}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#BFDBFE] bg-blue-50 px-5 text-sm font-semibold text-[#2563EB] transition-colors hover:bg-blue-100 active:scale-[0.99] dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-[#60A5FA] dark:hover:bg-blue-950/80"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Practice locally
            </button>
          ) : (
            <button
              type="button"
              disabled={creatingChallenge}
              onClick={onChallengeFriends}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#BFDBFE] bg-blue-50 px-5 text-sm font-semibold text-[#2563EB] transition-colors hover:bg-blue-100 active:scale-[0.99] disabled:opacity-55 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-[#60A5FA] dark:hover:bg-blue-950/80"
            >
              {creatingChallenge ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Share2 className="h-4 w-4" aria-hidden="true" />
              )}
              Challenge friends
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          {!isChallengeAttempt && (
            <button
              type="button"
              onClick={onRetakeExam}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 active:scale-[0.99] dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200 dark:hover:bg-zinc-900"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retake
            </button>
          )}
          {hasIncorrectOrSkipped && (
            <button
              type="button"
              onClick={onRetryIncorrect}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 active:scale-[0.99] dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200 dark:hover:bg-zinc-900"
            >
              Retry missed ({result.incorrectCount + result.unattemptedCount})
            </button>
          )}
          <button
            type="button"
            onClick={onReturnHome}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 active:scale-[0.99] dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Home
          </button>
        </div>
      </div>

      <ExportResultModal
        open={exportOpen}
        attempt={attempt}
        questionsById={questionsById}
        defaultTheme={theme}
        defaultParticipantName={defaultParticipantName}
        onClose={() => setExportOpen(false)}
      />
    </main>
  );
}
