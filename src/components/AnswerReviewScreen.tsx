import { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, MinusCircle, XCircle } from 'lucide-react';
import type { ExamAttempt, Question } from '../types';
import { formatScore } from '../lib/examEngine';

interface AnswerReviewScreenProps {
  attempt: ExamAttempt;
  questionsById: Map<string, Question>;
  onBackToResults: () => void;
  onRetakeExam: () => void;
}

type ReviewFilter = 'all' | 'correct' | 'incorrect' | 'unattempted';

export function AnswerReviewScreen({
  attempt,
  questionsById,
  onBackToResults,
  onRetakeExam,
}: AnswerReviewScreenProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const result = attempt.result;

  const items = useMemo(() => {
    if (!result) return [];
    return result.evaluations
      .map((evaluation, idx) => ({
        index: idx + 1,
        evaluation,
        question: questionsById.get(evaluation.questionId),
      }))
      .filter(
        (item): item is { index: number; evaluation: typeof item.evaluation; question: Question } =>
          Boolean(item.question)
      );
  }, [result, questionsById]);

  const filtered = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.evaluation.status === filter);
  }, [items, filter]);

  if (!result) return null;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 pb-16 sm:px-6">
      <div className="flex flex-col gap-4 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackToResults}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#7C3AED] dark:text-zinc-400 dark:hover:text-[#C4B5FD]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to results
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Answer review
          </h1>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-zinc-400">
            {attempt.examTitle} · {formatScore(result.obtainedMarks)} /{' '}
            {formatScore(result.totalMarks)} marks
          </p>
        </div>

        <button
          type="button"
          onClick={onRetakeExam}
          className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-[#BFDBFE] bg-blue-50 px-4 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-[#60A5FA] dark:hover:bg-blue-950/80"
        >
          Retake exam
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Filter reviewed answers"
        className="mt-5 flex flex-wrap gap-4 border-b border-slate-200 dark:border-zinc-800"
      >
        {(
          [
            { id: 'all', label: `All (${result.totalQuestions})` },
            { id: 'correct', label: `Correct (${result.correctCount})` },
            { id: 'incorrect', label: `Incorrect (${result.incorrectCount})` },
            { id: 'unattempted', label: `Skipped (${result.unattemptedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            onClick={() => setFilter(tab.id)}
            className={`-mb-px border-b-2 pb-2.5 text-xs font-semibold whitespace-nowrap tabular-nums transition-colors ${
              filter === tab.id
                ? 'border-[#7C3AED] text-[#7C3AED] dark:border-[#9333EA] dark:text-[#C4B5FD]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-zinc-800 dark:bg-[#13131A] dark:text-zinc-400">
          No questions in this filter.
        </div>
      ) : (
        <ol className="mt-5 space-y-4">
          {filtered.map(({ index, evaluation, question }) => {
            const orderedIds =
              attempt.optionOrderMap[question.id] ?? question.options.map((o) => o.id);
            const orderedOpts = orderedIds
              .map((id) => question.options.find((o) => o.id === id))
              .filter((o): o is { id: string; text: string } => Boolean(o));

            return (
              <li
                key={question.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-[#13131A]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                      Q{index}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-zinc-600">
                      ·
                    </span>
                    {evaluation.status === 'correct' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Correct
                      </span>
                    )}
                    {evaluation.status === 'incorrect' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-400">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Incorrect
                      </span>
                    )}
                    {evaluation.status === 'unattempted' && (
                      <span className="inline-flex items-center gap-1 font-medium text-slate-500 dark:text-zinc-400">
                        <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Skipped
                      </span>
                    )}
                  </div>

                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      evaluation.marksAwarded > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : evaluation.marksAwarded < 0
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    {evaluation.marksAwarded > 0 ? '+' : ''}
                    {formatScore(evaluation.marksAwarded)} mark
                    {Math.abs(evaluation.marksAwarded) === 1 ? '' : 's'}
                  </span>
                </div>

                <h2 className="mt-2.5 whitespace-pre-wrap text-[15px] font-semibold leading-relaxed text-slate-900 dark:text-zinc-100">
                  {question.questionText}
                </h2>

                <ul className="mt-3.5 space-y-2">
                  {orderedOpts.map((opt, optIdx) => {
                    const letter = String.fromCharCode(65 + optIdx);
                    const isSelected = evaluation.selectedOptionIds.includes(opt.id);
                    const isCorrect = evaluation.correctOptionIds.includes(opt.id);

                    let borderClass =
                      'border-slate-200 bg-slate-50 text-slate-600 dark:border-zinc-800 dark:bg-[#0B0B0F] dark:text-zinc-400';
                    let badgeLabel: string | null = null;
                    let badgeColor = '';

                    if (isCorrect && isSelected) {
                      borderClass =
                        'border-emerald-300 bg-emerald-50 text-slate-900 font-medium dark:border-emerald-800/60 dark:bg-emerald-950/45 dark:text-zinc-100';
                      badgeLabel = 'Your answer · Correct';
                      badgeColor = 'text-emerald-700 dark:text-emerald-300';
                    } else if (isCorrect) {
                      borderClass =
                        'border-emerald-200 bg-emerald-50/60 text-slate-900 font-medium dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-zinc-100';
                      badgeLabel = 'Correct answer';
                      badgeColor = 'text-emerald-700 dark:text-emerald-300';
                    } else if (isSelected) {
                      borderClass =
                        'border-rose-300 bg-rose-50 text-slate-900 font-medium dark:border-rose-800/60 dark:bg-rose-950/45 dark:text-zinc-100';
                      badgeLabel = 'Your answer';
                      badgeColor = 'text-rose-700 dark:text-rose-300';
                    }

                    return (
                      <li
                        key={opt.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${borderClass}`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span className="shrink-0 font-mono text-xs font-semibold">
                            {letter}
                          </span>
                          <span className="break-words">{opt.text}</span>
                        </div>
                        {badgeLabel && (
                          <span className={`shrink-0 text-xs font-semibold ${badgeColor}`}>
                            {badgeLabel}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {question.explanation && (
                  <div className="mt-3.5 border-t border-slate-200 pt-3 text-xs leading-relaxed text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
                    <span className="font-semibold text-slate-900 dark:text-zinc-200">
                      Explanation:{' '}
                    </span>
                    {question.explanation}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </main>
  );
}
