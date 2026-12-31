import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Eye,
  FileText,
  HelpCircle,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Pencil,
  Play,
  Share2,
  Zap,
} from 'lucide-react';
import type { AnswerVisibility, ExamConfig, ExamMode, OrderMode, Question } from '../types';
import { formatScore, getEligibleQuestions, validateExamConfig } from '../lib/examEngine';

interface ExamConfigScreenProps {
  defaultTitle: string;
  questions: Question[];
  initialConfig?: Partial<ExamConfig>;
  creatingChallenge?: boolean;
  onStartExam: (config: ExamConfig, eligibleQuestions: Question[]) => void;
  onCreateChallenge?: (config: ExamConfig, eligibleQuestions: Question[]) => void;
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
  creatingChallenge = false,
  onStartExam,
  onCreateChallenge,
  onBack,
  backLabel,
}: ExamConfigScreenProps) {
  const titleInputRef = useRef<HTMLInputElement | null>(null);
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

  const buildValidatedConfig = (): ExamConfig | null => {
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
      return null;
    }

    setValidationError(null);
    return config;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const config = buildValidatedConfig();
    if (!config) return;
    onStartExam(config, eligibleQuestions);
  };

  const handleChallengeClick = () => {
    if (!onCreateChallenge) return;
    const config = buildValidatedConfig();
    if (!config) return;
    onCreateChallenge(config, eligibleQuestions);
  };

  const parsedPos = Number(positiveStr);
  const parsedCount = Number(questionCountStr);
  const totalMarksPreview =
    Number.isFinite(parsedPos) && Number.isFinite(parsedCount) && parsedPos > 0 && parsedCount > 0
      ? formatScore(parsedPos * Math.min(parsedCount, eligibleQuestions.length || parsedCount))
      : '—';

  const numberInputClass =
    'mt-2 min-h-[46px] w-full rounded-xl border border-[#E6DFFF] bg-[#F7F5FF] px-3.5 font-mono text-[15px] font-bold text-slate-900 tabular-nums transition-colors focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-[#14141A] dark:text-zinc-100 dark:focus:border-[#A855F7]';

  const optionButtonClass = (active: boolean) =>
    `min-h-[48px] w-full rounded-2xl px-4 text-[14px] font-semibold transition-all duration-150 active:scale-[0.985] ${
      active
        ? 'bg-[#6D28D9] text-white shadow-[0_8px_20px_-8px_rgba(109,40,217,0.58)] dark:bg-[#7C3AED]'
        : 'border border-[#E5DFFF] bg-white text-slate-700 hover:border-[#C4B5FD] hover:bg-[#F7F5FF] dark:border-zinc-800 dark:bg-[#14141A] dark:text-zinc-300 dark:hover:bg-zinc-900'
    }`;

  return (
    <main className="relative flex w-full flex-1 flex-col items-center overflow-x-clip px-4 py-6 pb-14 sm:px-6 sm:py-8">
      <div className="relative z-10 w-full max-w-[540px]">
        {/* Circular floating back button */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label={backLabel}
            title={backLabel}
            onClick={onBack}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#EDE9FE] bg-white text-[#6D28D9] shadow-[0_4px_14px_-4px_rgba(109,40,217,0.2)] transition-colors hover:bg-[#F5F3FF] active:scale-[0.95] dark:border-zinc-800 dark:bg-[#14141A] dark:text-[#C4B5FD] dark:hover:bg-zinc-800"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="text-xs font-medium text-slate-400 tabular-nums dark:text-zinc-500">
            {eligibleQuestions.length} eligible · {totalMarksPreview} marks
          </span>
        </div>

        {/* Centered two-tone headline */}
        <div className="mt-3 text-center">
          <h1 className="font-display text-[30px] font-extrabold tracking-tight text-slate-950 sm:text-[36px] dark:text-white">
            Configure <span className="text-[#6D28D9] dark:text-[#A855F7]">Exam</span>
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-zinc-400">
            Set your preferences to start the exam
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* Soft lavender Exam Title banner */}
          <div className="flex items-center gap-3.5 rounded-2xl bg-[#F3EEFF] px-4 py-3.5 dark:bg-[#7C3AED]/15">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-[#6D28D9] shadow-xs dark:bg-[#14141A] dark:text-[#C4B5FD]">
              <FileText className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <label
                htmlFor="exam-title"
                className="block text-xs font-medium text-slate-500 dark:text-zinc-400"
              >
                Exam Title
              </label>
              <input
                ref={titleInputRef}
                id="exam-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setValidationError(null);
                }}
                placeholder="e.g., DBMS Practice Test"
                className="mt-0.5 w-full bg-transparent text-sm font-bold text-slate-900 placeholder-slate-400 focus:outline-none sm:text-[15px] dark:text-white dark:placeholder-zinc-500"
              />
            </div>
            <button
              type="button"
              aria-label="Edit exam title"
              onClick={() => titleInputRef.current?.focus()}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#6D28D9] transition-colors hover:bg-white/80 dark:text-[#C4B5FD] dark:hover:bg-white/10"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* 3-Column numeric specification strip with vertical hairlines */}
          <div>
            <div className="grid grid-cols-3 gap-2 sm:gap-0 sm:divide-x sm:divide-[#E8E1FF] dark:sm:divide-zinc-800">
              <div className="sm:pr-3">
                <label
                  htmlFor="exam-qcount"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 sm:text-xs dark:text-zinc-300"
                >
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#6D28D9] text-white dark:bg-[#7C3AED]">
                    <HelpCircle className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span className="truncate">Total Questions</span>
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
                  className={numberInputClass}
                />
              </div>

              <div className="sm:px-3">
                <label
                  htmlFor="exam-pos-marks"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 sm:text-xs dark:text-zinc-300"
                >
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#6D28D9] text-white dark:bg-[#7C3AED]">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span className="truncate">Marks / Correct</span>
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
                  className={numberInputClass}
                />
              </div>

              <div className="sm:pl-3">
                <label
                  htmlFor="exam-neg-marks"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 sm:text-xs dark:text-zinc-300"
                >
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#6D28D9] text-white dark:bg-[#7C3AED]">
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span className="truncate">Negative Mark</span>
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
                  className={numberInputClass}
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {MARKING_PRESETS.map((preset) => {
                const active =
                  Number(positiveStr) === preset.positive &&
                  Number(negativeStr) === preset.negative;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.positive, preset.negative)}
                    className={`min-h-[34px] rounded-xl px-3 font-mono text-xs font-semibold tabular-nums transition-colors active:scale-[0.98] ${
                      active
                        ? 'bg-[#EDE9FE] text-[#5B21B6] ring-1 ring-[#7C3AED]/40 dark:bg-[#7C3AED]/25 dark:text-[#DDD6FE]'
                        : 'border border-slate-200 bg-white text-slate-500 hover:border-[#C4B5FD] hover:text-[#6D28D9] dark:border-zinc-800 dark:bg-[#14141A] dark:text-zinc-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {hasUnverifiedWithAnswers && (
              <label className="mt-4 flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={includeUnverified}
                  onChange={(e) => handleToggleIncludeUnverified(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#6D28D9]"
                />
                <span>
                  Include unverified questions with answers (
                  {answeredTotalCount - verifiedCount} extra)
                </span>
              </label>
            )}
          </div>

          {/* Split rounded toggle groups */}
          <div className="space-y-5">
            <div>
              <div className="mb-2.5 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <List className="h-4 w-4 text-[#6D28D9] dark:text-[#A855F7]" aria-hidden="true" />
                Questions Order
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(['original', 'shuffled'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setQuestionOrder(mode)}
                    className={`${optionButtonClass(questionOrder === mode)} capitalize`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2.5 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <ListOrdered className="h-4 w-4 text-[#6D28D9] dark:text-[#A855F7]" aria-hidden="true" />
                Options Order
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(['original', 'shuffled'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setOptionOrder(mode)}
                    className={`${optionButtonClass(optionOrder === mode)} capitalize`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2.5 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Zap className="h-4 w-4 text-[#6D28D9] dark:text-[#A855F7]" aria-hidden="true" />
                Exam Mode
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { id: 'practice', label: 'Practice' },
                    { id: 'exam', label: 'Strict Exam' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setExamMode(mode.id)}
                    className={optionButtonClass(examMode === mode.id)}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2.5 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Eye className="h-4 w-4 text-[#6D28D9] dark:text-[#A855F7]" aria-hidden="true" />
                Show Answers
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { id: 'after_submission', label: 'After Submit' },
                    { id: 'end_only', label: 'Review Only' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setAnswerVisibility(mode.id)}
                    className={optionButtonClass(answerVisibility === mode.id)}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Timer switch row */}
          <div className="border-t border-[#ECE7FF] pt-5 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F3EEFF] text-[#6D28D9] dark:bg-[#7C3AED]/20 dark:text-[#C4B5FD]">
                  <Clock className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">Timer</p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Auto-submits when time runs out.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={timerEnabled}
                onClick={() => setTimerEnabled((v) => !v)}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
                  timerEnabled
                    ? 'bg-[#6D28D9] dark:bg-[#7C3AED]'
                    : 'bg-slate-200 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                    timerEnabled ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {timerEnabled && (
              <div className="mt-4 max-w-[160px] pl-12">
                <label
                  htmlFor="exam-duration-mins"
                  className="block text-xs font-semibold text-slate-600 dark:text-zinc-400"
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
                  className={numberInputClass}
                />
              </div>
            )}
          </div>

          {validationError && (
            <p
              role="alert"
              className="rounded-2xl border border-blue-200 bg-blue-50 p-3.5 text-sm font-medium text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200"
            >
              {validationError}
            </p>
          )}

          {/* Primary Start Exam CTA + Share Challenge */}
          <div className="space-y-3 pt-1">
            <button
              type="submit"
              disabled={eligibleQuestions.length === 0}
              className="inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#6D28D9] px-6 text-[15px] font-bold text-white shadow-[0_12px_28px_-10px_rgba(109,40,217,0.62)] transition-all hover:bg-[#5B21B6] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9] dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
            >
              <Play className="h-4.5 w-4.5" aria-hidden="true" />
              Start Exam
            </button>
            {onCreateChallenge && (
              <button
                type="button"
                disabled={eligibleQuestions.length === 0 || creatingChallenge}
                onClick={handleChallengeClick}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-[1.5px] border-[#7C3AED] bg-white px-5 text-sm font-semibold text-[#6D28D9] transition-colors hover:bg-[#F5F3FF] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#A855F7]/70 dark:bg-[#14141A] dark:text-[#C4B5FD] dark:hover:bg-[#7C3AED]/15"
              >
                {creatingChallenge ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                )}
                Share Challenge with Friends
              </button>
            )}
          </div>
        </form>
      </div>
    </main>
  );
}
