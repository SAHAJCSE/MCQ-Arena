import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Question, SourceDocument } from '../types';

interface ExtractionPreviewScreenProps {
  sourceDoc: SourceDocument | null;
  questions: Question[];
  warnings: string[];
  onEditQuestion: (question: Question) => void;
  onAddQuestion: () => void;
  onDeleteQuestion: (questionId: string) => void;
  onVerifyQuestion: (questionId: string) => void;
  onRemoveDuplicates: () => void;
  onContinue: () => void;
  onBackHome: () => void;
}

type FilterMode = 'all' | 'verified' | 'needs_review';
type ViewTab = 'questions' | 'text';

export function ExtractionPreviewScreen({
  sourceDoc,
  questions,
  warnings,
  onEditQuestion,
  onAddQuestion,
  onDeleteQuestion,
  onVerifyQuestion,
  onRemoveDuplicates,
  onContinue,
  onBackHome,
}: ExtractionPreviewScreenProps) {
  const [viewTab, setViewTab] = useState<ViewTab>('questions');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => {
    const total = questions.length;
    const verified = questions.filter((q) => q.verificationStatus === 'verified').length;
    const needsReview = total - verified;
    const duplicates = questions.filter((q) => Boolean(q.duplicateOfId)).length;
    const withAnswers = questions.filter((q) => q.correctOptionIds.length > 0).length;
    return { total, verified, needsReview, duplicates, withAnswers };
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    if (filter === 'verified') {
      return questions.filter((q) => q.verificationStatus === 'verified');
    }
    if (filter === 'needs_review') {
      return questions.filter((q) => q.verificationStatus !== 'verified');
    }
    return questions;
  }, [questions, filter]);

  const getOptionLetter = (index: number) => String.fromCharCode(65 + index);

  const handleCopyText = async () => {
    if (!sourceDoc?.extractedText) return;
    try {
      await navigator.clipboard.writeText(sourceDoc.extractedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 pb-24 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-zinc-800">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#7C3AED] dark:text-zinc-400 dark:hover:text-[#C084FC]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Upload another file
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Extracted questions
          </h1>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-zinc-400">
            {sourceDoc ? `${sourceDoc.fileName} · ` : ''}
            {stats.total} detected · {stats.withAnswers} with answers · {stats.needsReview}{' '}
            need review
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAddQuestion}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF] dark:border-zinc-700 dark:bg-transparent dark:text-[#60A5FA] dark:hover:bg-[#3B82F6]/10 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add
          </button>
          <button
            type="button"
            onClick={onContinue}
            disabled={stats.withAnswers === 0}
            className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 text-xs font-semibold text-white hover:bg-[#6D28D9] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:bg-[#9333EA] dark:hover:bg-[#7E22CE] dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500 whitespace-nowrap"
          >
            Configure exam
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {warnings.length > 0 && (
        <div
          role="status"
          className="mt-5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-sm text-[#1E3A8A] dark:border-[#3B82F6]/30 dark:bg-[#3B82F6]/10 dark:text-[#BFDBFE]"
        >
          {warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800">
        <div role="tablist" aria-label="View converted output" className="flex items-center gap-5">
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'questions'}
            onClick={() => setViewTab('questions')}
            className={`min-h-[40px] border-b-2 text-xs font-semibold transition-colors tabular-nums ${
              viewTab === 'questions'
                ? 'border-[#7C3AED] text-[#7C3AED] dark:border-[#A855F7] dark:text-[#C084FC]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Questions ({stats.total})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'text'}
            onClick={() => setViewTab('text')}
            className={`min-h-[40px] border-b-2 text-xs font-semibold transition-colors ${
              viewTab === 'text'
                ? 'border-[#2563EB] text-[#2563EB] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            Extracted text
          </button>
        </div>

        {viewTab === 'questions' && (
          <div className="flex flex-wrap items-center gap-3 pb-2 text-xs">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'verified', label: `Verified (${stats.verified})` },
                { id: 'needs_review', label: `Review (${stats.needsReview})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`font-medium transition-colors tabular-nums ${
                  filter === tab.id
                    ? 'text-slate-900 underline decoration-[#7C3AED] decoration-2 underline-offset-4 dark:text-white dark:decoration-[#A855F7]'
                    : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}

            {stats.duplicates > 0 && (
              <button
                type="button"
                onClick={onRemoveDuplicates}
                className="font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
              >
                Clear {stats.duplicates} duplicate{stats.duplicates === 1 ? '' : 's'}
              </button>
            )}
          </div>
        )}
      </div>

      {viewTab === 'text' ? (
        <section className="mt-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14141A]">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Converted plain text
            </h2>
            {sourceDoc?.extractedText && (
              <button
                type="button"
                onClick={() => void handleCopyText()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF] dark:border-zinc-700 dark:bg-transparent dark:text-[#60A5FA] dark:hover:bg-[#3B82F6]/10"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy text
                  </>
                )}
              </button>
            )}
          </div>
          {sourceDoc?.extractedText ? (
            <pre className="mt-4 max-h-[60dvh] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-900 dark:border-zinc-800 dark:bg-[#0B0B0F] dark:text-zinc-200">
              {sourceDoc.extractedText}
            </pre>
          ) : (
            <p className="mt-4 text-sm text-slate-500 dark:text-zinc-400">
              No raw text preview was saved for this set.
            </p>
          )}
        </section>
      ) : questions.length === 0 ? (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-[#14141A]">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No questions detected
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-zinc-400">
            Check the Extracted text tab or add a question manually.
          </p>
          <button
            type="button"
            onClick={onAddQuestion}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#7C3AED] px-5 text-sm font-semibold text-white hover:bg-[#6D28D9] dark:bg-[#9333EA]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add question
          </button>
        </div>
      ) : (
        <ol className="mt-5 space-y-3">
          {filteredQuestions.map((q) => {
            const displayIdx = questions.findIndex((item) => item.id === q.id) + 1;
            const isVerified = q.verificationStatus === 'verified';
            return (
              <li
                key={q.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#14141A]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums dark:text-zinc-400">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      Q{displayIdx}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {q.questionType === 'multiple'
                        ? 'Multiple select'
                        : q.questionType === 'boolean'
                          ? 'True / False'
                          : 'Single choice'}
                    </span>
                    {q.sourcePage && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Page {q.sourcePage}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    {isVerified ? (
                      <span className="inline-flex items-center gap-1 font-medium text-[#7C3AED] dark:text-[#C084FC]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-[#2563EB] dark:text-[#60A5FA]">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        Needs review
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!isVerified && q.correctOptionIds.length > 0 && q.options.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => onVerifyQuestion(q.id)}
                        className="min-h-[32px] rounded-md px-2.5 text-xs font-semibold text-[#7C3AED] hover:bg-[#F5F3FF] dark:text-[#C084FC] dark:hover:bg-[#A855F7]/10"
                      >
                        Verify
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Edit question ${displayIdx}`}
                      onClick={() => onEditQuestion(q)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete question ${displayIdx}`}
                      onClick={() => onDeleteQuestion(q.id)}
                      className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <h2 className="mt-2.5 text-[15px] font-semibold leading-relaxed text-slate-900 dark:text-white">
                  {q.questionText}
                </h2>

                {q.reviewReason && !isVerified && (
                  <p className="mt-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                    {q.reviewReason}
                  </p>
                )}

                <ul className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {q.options.map((opt, idx) => {
                    const isCorrect = q.correctOptionIds.includes(opt.id);
                    return (
                      <li
                        key={opt.id}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm ${
                          isCorrect
                            ? 'border-[#7C3AED]/45 bg-[#F5F3FF] font-medium text-slate-900 dark:border-[#A855F7]/50 dark:bg-[#A855F7]/10 dark:text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-zinc-800 dark:bg-[#0B0B0F] dark:text-zinc-400'
                        }`}
                      >
                        <span
                          className={`font-mono text-xs font-semibold shrink-0 ${
                            isCorrect
                              ? 'text-[#7C3AED] dark:text-[#C084FC]'
                              : 'text-slate-400 dark:text-zinc-500'
                          }`}
                        >
                          {getOptionLetter(idx)}
                        </span>
                        <span className="flex-1 break-words">{opt.text}</span>
                        {isCorrect && (
                          <span className="text-xs font-semibold text-[#7C3AED] dark:text-[#C084FC] shrink-0">
                            Answer
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {q.explanation && (
                  <p className="mt-3 border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      Explanation:{' '}
                    </span>
                    {q.explanation}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 py-3 pb-safe backdrop-blur-sm sm:hidden dark:border-zinc-800 dark:bg-[#0B0B0F]/95">
        <button
          type="button"
          onClick={onContinue}
          disabled={stats.withAnswers === 0}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-5 text-sm font-semibold text-white disabled:bg-slate-200 disabled:text-slate-500 dark:bg-[#9333EA] dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
        >
          Configure exam ({stats.withAnswers} ready)
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </main>
  );
}
