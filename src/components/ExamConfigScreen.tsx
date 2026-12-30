import { useMemo, useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import type { AnswerVisibility, ExamConfig, ExamMode, OrderMode, Question } from '../types';
import { formatScore, getEligibleQuestions, validateExamConfig } from '../lib/examEngine';

interface ExamConfigScreenProps {
  defaultTitle: string;
  questions: Question[];
  initialConfig?: Partial<ExamConfig>;
  onStartExam: (config: ExamConfig, eligibleQuestions: Question[]) => void;
  onBack: () => void;
  backLabel: string;
}

const MARKING_PRESETS = [
  { id: 'standard', label: '+1 / 0', positive: 1, negative: 0 },
  { id: 'competitive', label: '+2 / -0.5', positive: 2, negative: 0.5 },
  { id: 'strict', label: '+4 / -1', positive: 4, negative: 1 },
] as const;

export function ExamConfigScreen({
  defaultTitle,
  questions,
  initialConfig,
  onStartExam,
  onBack,
  backLabel,
}: ExamConfigScreenProps) {
  const [title, setTitle] = useState(initialConfig?.title ?? defaultTitle);
  const [includeUnverified, setIncludeUnverified] = useState(
    initialConfig?.includeUnverified ?? false
  );

  const eligibleQuestions = useMemo(
    () => getEligibleQuestions(questions, includeUnverified),
    [questions, includeUnverified]
  );
  const verifiedCount = useMemo(
    () => getEligibleQuestions(questions, false).length,
    [questions]
  );
  const answeredTotalCount = useMemo(
    () => getEligibleQuestions(questions, true).length,
    [questions]
  );
  const hasUnverifiedWithAnswers = answeredTotalCount > verifiedCount;

  const [questionCountStr, setQuestionCountStr] = useState(
    String(
      Math.min(
        initialConfig?.questionCount ?? (verifiedCount || answeredTotalCount || 1),
        Math.max(1, verifiedCount || answeredTotalCount || 1)
      )
    )
  );
  const [positiveStr, setPositiveStr] = useState(
    String(initialConfig?.positiveMarks ?? 1)
  );
  const [negativeStr, setNegativeStr] = useState(
    String(initialConfig?.negativeMarks ?? 0)
  );
  const [questionOrder, setQuestionOrder] = useState<OrderMode>(
    initialConfig?.questionOrder ?? 'original'
  );
  const [optionOrder, setOptionOrder] = useState<OrderMode>(
    initialConfig?.optionOrder ?? 'original'
  );
  const [examMode, setExamMode] = useState<ExamMode>(
    initialConfig?.examMode ?? 'practice'
  );
  const [answerVisibility, setAnswerVisibility] = useState<AnswerVisibility>(
    initialConfig?.answerVisibility ?? 'after_submission'
  );
  const [timerEnabled, setTimerEnabled] = useState(Boolean(initialConfig?.durationSeconds));
  const [durationMinutesStr, setDurationMinutesStr] = useState(
    String(initialConfig?.durationSeconds ? Math.round(initialConfig.durationSeconds / 60) : 15)
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleToggleIncludeUnverified = (next: boolean) => {
    setIncludeUnverified(next);
    const nextPool = getEligibleQuestions(questions, next).length;
    const currentCount = Number(questionCountStr);
    if (
      !Number.isFinite(currentCount) ||
      currentCount > nextPool ||
      currentCount === eligibleQuestions.length
    ) {
      setQuestionCountStr(String(Math.max(1, nextPool)));
    }
    setValidationError(null);
  };

  const applyPreset = (positive: number, negative: number) => {
    setPositiveStr(String(positive));
    setNegativeStr(String(negative));
    setValidationError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const config: ExamConfig = {
      title: title.trim(),
      questionCount: Number(questionCountStr),
      positiveMarks: Number(positiveStr),
      negativeMarks: Number(negativeStr),
      questionOrder,
      optionOrder,
      examMode,
      answerVisibility,
      durationSeconds: timerEnabled ? Number(durationMinutesStr) * 60 : undefined,
      includeUnverified,
    };

    const err = validateExamConfig(config, eligibleQuestions.length);
    if (err) {
      setValidationError(err);
      return;
    }

    setValidationError(null);
    onStartExam(config, eligibleQuestions);
  };

  const parsedPos = Number(positiveStr);
  const parsedCount = Number(questionCountStr);
  const totalMarksPreview =
    Number.isFinite(parsedPos) && Number.isFinite(parsedCount) && parsedPos > 0 && parsedCount > 0
      ? formatScore(parsedPos * Math.min(parsedCount, eligibleQuestions.length || parsedCount))
      : '—';

  const inputClass =
    'mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder-slate-400 focus:border-[#7C3AED] focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-[#9333EA]';

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-8 sm:px-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#7C3AED] dark:text-zinc-400 dark:hover:text-[#A78BFA]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {backLabel}
        </button>

        <div className="mb-5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Configure exam
          </h1>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-zinc-400">
            {eligibleQuestions.length} eligible · {totalMarksPreview} total marks
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#13131A]">
            <div>
              <label
                htmlFor="exam-title"
                className="block text-xs font-medium text-slate-600 dark:text-zinc-400"
              >
                Exam title
              </label>
              <input
                id="exam-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setValidationError(null);
                }}
                placeholder="e.g., DBMS Practice Test"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="exam-qcount"
                  className="block text-xs font-medium text-slate-600 dark:text-zinc-400"
                >
                  Questions
                </label>
                <input
                  id="exam-qcount"
                  type="number"
                  min={1}
                  max={Math.max(1, eligibleQuestions.length)}
                  step={1}
                  value={questionCountStr}
                  onChange={(e) => {
                    setQuestionCountStr(e.target.value);
                    setValidationError(null);
                  }}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="exam-pos-marks"
                  className="block text-xs font-medium text-slate-600 dark:text-zinc-400"
                >
                  Marks / correct
                </label>
                <input
                  id="exam-pos-marks"
                  type="number"
                  min={0.1}
                  step="any"
                  value={positiveStr}
                  onChange={(e) => {
                    setPositiveStr(e.target.value);
                    setValidationError(null);
                  }}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="exam-neg-marks"
                  className="block text-xs font-medium text-slate-600 dark:text-zinc-400"
                >
                  Negative mark
                </label>
                <input
                  id="exam-neg-marks"
                  type="number"
                  min={0}
                  step="any"
                  value={negativeStr}
                  onChange={(e) => {
                    setNegativeStr(e.target.value);
                    setValidationError(null);
                  }}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {MARKING_PRESETS.map((preset) => {
                const active =
                  Number(positiveStr) === preset.positive &&
                  Number(negativeStr) === preset.negative;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.positive, preset.negative)}
                    className={`min-h-[36px] rounded-lg border px-3 font-mono text-xs font-semibold tabular-nums transition-colors active:scale-[0.98] ${
                      active
                        ? 'border-[#7C3AED] bg-[#7C3AED] text-white dark:border-[#9333EA] dark:bg-[#9333EA]'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-[#7C3AED] hover:text-[#7C3AED] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-[#9333EA] dark:hover:text-[#C4B5FD]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {hasUnverifiedWithAnswers && (
              <label className="flex items-start gap-3 border-t border-slate-200 pt-4 text-sm text-slate-900 dark:border-zinc-800 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={includeUnverified}
                  onChange={(e) => handleToggleIncludeUnverified(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-[#7C3AED]"
                />
                <span>
                  Include unverified questions with answers (
                  {answeredTotalCount - verifiedCount} extra)
                </span>
              </label>
            )}
          </div>

          <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#13131A]">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                  Questions order
                </span>
                <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-zinc-800 dark:bg-[#0B0B0F]">
                  {(['original', 'shuffled'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setQuestionOrder(mode)}
                      className={`min-h-[36px] rounded-md text-xs font-semibold capitalize transition-colors ${
                        questionOrder === mode
                          ? 'bg-white text-[#7C3AED] border border-slate-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-[#C4B5FD]'
                          : 'border border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                  Options order
                </span>
                <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-zinc-800 dark:bg-[#0B0B0F]">
                  {(['original', 'shuffled'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setOptionOrder(mode)}
                      className={`min-h-[36px] rounded-md text-xs font-semibold capitalize transition-colors ${
                        optionOrder === mode
                          ? 'bg-white text-[#2563EB] border border-slate-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-[#60A5FA]'
                          : 'border border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                  Exam mode
                </span>
                <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-zinc-800 dark:bg-[#0B0B0F]">
                  {(
                    [
                      { id: 'practice', label: 'Practice' },
                      { id: 'exam', label: 'Strict exam' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setExamMode(mode.id)}
                      className={`min-h-[36px] rounded-md text-xs font-semibold transition-colors ${
                        examMode === mode.id
                          ? 'bg-white text-[#7C3AED] border border-slate-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-[#C4B5FD]'
                          : 'border border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                  Show answers
                </span>
                <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-zinc-800 dark:bg-[#0B0B0F]">
                  {(
                    [
                      { id: 'after_submission', label: 'After submit' },
                      { id: 'end_only', label: 'Review only' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setAnswerVisibility(mode.id)}
                      className={`min-h-[36px] rounded-md px-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                        answerVisibility === mode.id
                          ? 'bg-white text-[#2563EB] border border-slate-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-[#60A5FA]'
                          : 'border border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-zinc-800">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Timer</p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Auto-submits when time runs out.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={timerEnabled}
                onClick={() => setTimerEnabled((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                  timerEnabled
                    ? 'border-[#7C3AED] bg-[#7C3AED] dark:border-[#9333EA] dark:bg-[#9333EA]'
                    : 'border-slate-300 bg-slate-200 dark:border-zinc-700 dark:bg-zinc-800'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    timerEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {timerEnabled && (
              <div className="max-w-[160px]">
                <label
                  htmlFor="exam-duration-mins"
                  className="block text-xs font-medium text-slate-600 dark:text-zinc-400"
                >
                  Minutes
                </label>
                <input
                  id="exam-duration-mins"
                  type="number"
                  min={1}
                  max={240}
                  step={1}
                  value={durationMinutesStr}
                  onChange={(e) => setDurationMinutesStr(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            )}
          </div>

          {validationError && (
            <p
              role="alert"
              className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm font-medium text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200"
            >
              {validationError}
            </p>
          )}

          <button
            type="submit"
            disabled={eligibleQuestions.length === 0}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:bg-[#9333EA] dark:hover:bg-[#7E22CE] dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Start exam
          </button>
        </form>
      </div>
    </main>
  );
}
