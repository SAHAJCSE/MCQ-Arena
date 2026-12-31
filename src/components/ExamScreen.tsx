import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Timer, X } from 'lucide-react';
import type { ExamAttempt, Question } from '../types';
import { formatDuration } from '../lib/examEngine';

interface ExamScreenProps {
  attempt: ExamAttempt;
  question: Question;
  orderedOptions: { id: string; text: string }[];
  selectedOptionIds: string[];
  remainingSeconds?: number;
  onToggleOption: (optionId: string) => void;
  onClearSelection: () => void;
  onSubmitAnswer: () => void;
  onPrevQuestion?: () => void;
  onNextQuestion?: () => void;
  onExitExam: () => void;
}

const TIMER_RING_RADIUS = 10;
const TIMER_RING_CIRC = 2 * Math.PI * TIMER_RING_RADIUS;

/**
 * Minimal, centered, distraction-free examination screen (White + Blue + Violet, Light/Dark).
 * Never renders correct answers, explanations, hints, or correctness indicators.
 */
export function ExamScreen({
  attempt,
  question,
  orderedOptions,
  selectedOptionIds,
  remainingSeconds,
  onToggleOption,
  onClearSelection,
  onSubmitAnswer,
  onPrevQuestion,
  onNextQuestion,
  onExitExam,
}: ExamScreenProps) {
  const submittingRef = useRef(false);
  const currentNum = attempt.currentIndex + 1;
  const totalNum = attempt.questionIds.length;
  const progressFraction = totalNum > 0 ? currentNum / totalNum : 0;

  const totalDuration = attempt.configSnapshot.durationSeconds ?? 0;
  const timeFraction = useMemo(() => {
    if (remainingSeconds === undefined) return 1;
    if (totalDuration > 0) return Math.max(0, Math.min(1, remainingSeconds / totalDuration));
    return 1;
  }, [remainingSeconds, totalDuration]);

  const timerLevel: 'normal' | 'warning' | 'critical' = useMemo(() => {
    if (remainingSeconds === undefined) return 'normal';
    if (remainingSeconds <= 30) return 'critical';
    if (remainingSeconds <= 120 || (totalDuration > 0 && timeFraction <= 0.25)) {
      return 'warning';
    }
    return 'normal';
  }, [remainingSeconds, totalDuration, timeFraction]);

  // Trigger non-blocking low-time inline alerts when crossing key thresholds
  const [activeTimeAlert, setActiveTimeAlert] = useState<{
    id: string;
    level: 'warning' | 'critical';
    message: string;
  } | null>(null);
  const shownAlertIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    shownAlertIdsRef.current.clear();
    setActiveTimeAlert(null);
  }, [attempt.id]);

  useEffect(() => {
    if (remainingSeconds === undefined || remainingSeconds <= 0) return;

    let candidate: { id: string; level: 'warning' | 'critical'; message: string } | null = null;
    if (remainingSeconds <= 30) {
      candidate = {
        id: 'crit_30',
        level: 'critical',
        message: 'Less than 30 seconds left! Exam submits automatically at 00:00.',
      };
    } else if (remainingSeconds <= 60) {
      candidate = {
        id: 'warn_60',
        level: 'warning',
        message: '1 minute left — finalize your remaining answers.',
      };
    } else if (remainingSeconds <= 120 && totalDuration > 180) {
      candidate = {
        id: 'warn_120',
        level: 'warning',
        message: '2 minutes remaining — keep a steady pace.',
      };
    }

    if (candidate && !shownAlertIdsRef.current.has(candidate.id)) {
      shownAlertIdsRef.current.add(candidate.id);
      setActiveTimeAlert(candidate);
    }
  }, [remainingSeconds, totalDuration]);

  useEffect(() => {
    submittingRef.current = false;
  }, [attempt.currentIndex, question.id]);

  const handleSafeSubmit = () => {
    if (submittingRef.current || selectedOptionIds.length === 0) return;
    submittingRef.current = true;
    onSubmitAnswer();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const key = e.key.toLowerCase();
      const letterIdx = key.length === 1 && key >= 'a' && key <= 'h' ? key.charCodeAt(0) - 97 : -1;
      const numIdx = key.length === 1 && key >= '1' && key <= '8' ? Number(key) - 1 : -1;
      const targetIdx = letterIdx >= 0 ? letterIdx : numIdx;
      if (targetIdx >= 0 && targetIdx < orderedOptions.length) {
        e.preventDefault();
        onToggleOption(orderedOptions[targetIdx].id);
      } else if (key === 'enter' && selectedOptionIds.length > 0) {
        e.preventDefault();
        handleSafeSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const selectedLetters = orderedOptions
    .map((opt, idx) => (selectedOptionIds.includes(opt.id) ? String.fromCharCode(65 + idx) : null))
    .filter((l): l is string => Boolean(l));

  const ringStroke =
    timerLevel === 'critical'
      ? '#E11D48'
      : timerLevel === 'warning'
        ? '#D97706'
        : '#2563EB';

  return (
    <div className="flex min-h-[100dvh] flex-col bg-white text-slate-900 dark:bg-[#0B0B0F] dark:text-zinc-100">
      <header className="border-b border-slate-200 px-4 py-3.5 sm:px-6 dark:border-zinc-800">
        <div className="mx-auto max-w-xl">
          <div className="flex items-center justify-between gap-3">
            <h1 className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {attempt.examTitle}
            </h1>
            <div className="flex shrink-0 items-center gap-3">
              {remainingSeconds !== undefined && (
                <div
                  role="timer"
                  aria-live="off"
                  aria-label={`Time remaining: ${formatDuration(remainingSeconds)}`}
                  className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-1 transition-colors ${
                    timerLevel === 'critical'
                      ? 'animate-timer-crit text-rose-700 dark:text-rose-300'
                      : timerLevel === 'warning'
                        ? 'animate-timer-warn text-amber-800 dark:text-amber-300'
                        : 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-[#60A5FA]'
                  }`}
                >
                  <div className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                    <svg
                      className="absolute inset-0 h-6 w-6 -rotate-90"
                      viewBox="0 0 26 26"
                      aria-hidden="true"
                    >
                      <circle
                        cx="13"
                        cy="13"
                        r={TIMER_RING_RADIUS}
                        fill="none"
                        stroke="currentColor"
                        strokeOpacity="0.2"
                        strokeWidth="2.5"
                      />
                      <circle
                        cx="13"
                        cy="13"
                        r={TIMER_RING_RADIUS}
                        fill="none"
                        stroke={ringStroke}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray={TIMER_RING_CIRC}
                        strokeDashoffset={TIMER_RING_CIRC * (1 - timeFraction)}
                        className="transition-[stroke-dashoffset,stroke] duration-700 ease-linear"
                      />
                    </svg>
                    <Timer className="h-3 w-3" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-xs font-bold tracking-tight tabular-nums sm:text-[13px]">
                    {formatDuration(remainingSeconds)}
                  </span>
                </div>
              )}
              <span
                aria-label={`Question ${currentNum} of ${totalNum}`}
                className="font-mono text-sm font-bold text-[#7C3AED] tabular-nums dark:text-[#C4B5FD]"
              >
                {String(currentNum).padStart(2, '0')} / {String(totalNum).padStart(2, '0')}
              </span>
            </div>
          </div>

          <div
            role="progressbar"
            aria-valuenow={currentNum}
            aria-valuemin={1}
            aria-valuemax={totalNum}
            aria-label="Examination progress"
            className="mt-3 h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-800"
          >
            <div
              className="h-full origin-left bg-[#7C3AED] transition-transform duration-200 ease-out dark:bg-[#9333EA]"
              style={{ transform: `scaleX(${progressFraction})` }}
            />
          </div>

          {activeTimeAlert && (
            <div
              role="alert"
              className={`animate-alert-slide mt-3 flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                activeTimeAlert.level === 'critical'
                  ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                  : 'bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
              }`}
            >
              <span className="flex items-center gap-2">
                <AlertTriangle
                  className={`h-4 w-4 shrink-0 ${
                    activeTimeAlert.level === 'critical' ? 'animate-pulse text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
                  }`}
                  aria-hidden="true"
                />
                {activeTimeAlert.message}
              </span>
              <button
                type="button"
                aria-label="Dismiss time alert"
                onClick={() => setActiveTimeAlert(null)}
                className="shrink-0 p-0.5 opacity-75 transition-opacity hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-6 pb-28 sm:px-6">
        <article className="w-full rounded-xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-zinc-800 dark:bg-[#13131A]">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-xs font-semibold text-[#2563EB] tabular-nums dark:text-[#60A5FA]">
              Q{currentNum}
              {question.questionType === 'multiple' ? ' · Select all that apply' : ''}
            </p>
            {selectedLetters.length > 0 && (
              <p className="text-xs font-semibold text-[#7C3AED] tabular-nums dark:text-[#C4B5FD]">
                Selected: {selectedLetters.join(', ')}
              </p>
            )}
          </div>

          <h2 className="mt-3 whitespace-pre-wrap text-lg font-semibold leading-relaxed text-slate-900 sm:text-xl dark:text-zinc-100">
            {question.questionText}
          </h2>

          <div
            role={question.questionType === 'multiple' ? 'group' : 'radiogroup'}
            aria-label={`Answer options for question ${currentNum}`}
            className="mt-6 space-y-2.5"
          >
            {orderedOptions.map((option, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isSelected = selectedOptionIds.includes(option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  role={question.questionType === 'multiple' ? 'checkbox' : 'radio'}
                  aria-checked={isSelected}
                  onClick={() => onToggleOption(option.id)}
                  className={`flex min-h-[54px] w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left transition-colors duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:border-[#7C3AED] ${
                    isSelected
                      ? 'border-[#7C3AED] bg-violet-50 text-slate-900 dark:border-[#9333EA] dark:bg-violet-950/35 dark:text-zinc-100'
                      : 'border-slate-200 bg-white text-slate-900 hover:border-blue-300 hover:bg-blue-50/40 dark:border-zinc-800 dark:bg-[#0B0B0F] dark:text-zinc-100 dark:hover:border-blue-800 dark:hover:bg-blue-950/25'
                  }`}
                >
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold transition-colors ${
                      isSelected
                        ? 'bg-[#7C3AED] text-white dark:bg-[#9333EA]'
                        : 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-[#60A5FA]'
                    }`}
                  >
                    {isSelected ? <Check className="h-4 w-4" aria-hidden="true" /> : letter}
                  </span>
                  <span className="flex-1 break-words text-[15px] font-medium leading-relaxed">
                    {option.text}
                  </span>
                </button>
              );
            })}
          </div>
        </article>

        <button
          type="button"
          onClick={onExitExam}
          className="mt-4 text-xs font-medium text-slate-500 transition-colors hover:text-[#2563EB] dark:text-zinc-400 dark:hover:text-[#60A5FA]"
        >
          Save &amp; exit
        </button>
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white px-4 py-3 pb-safe sm:px-6 dark:border-zinc-800 dark:bg-[#0B0B0F]">
        <div className="mx-auto flex max-w-xl items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onPrevQuestion}
            disabled={!onPrevQuestion || currentNum <= 1}
            className="min-h-[46px] rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 sm:px-4 sm:text-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={onClearSelection}
            disabled={selectedOptionIds.length === 0}
            className="min-h-[46px] rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-blue-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 sm:px-4 sm:text-sm dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-[#60A5FA] dark:hover:bg-blue-950/70 dark:disabled:border-zinc-800 dark:disabled:bg-zinc-900 dark:disabled:text-zinc-600"
          >
            Clear
          </button>
          {onNextQuestion && currentNum < totalNum && (
            <button
              type="button"
              onClick={onNextQuestion}
              className="min-h-[46px] rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 active:scale-[0.99] sm:px-4 sm:text-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Next
            </button>
          )}
          <button
            type="button"
            onClick={handleSafeSubmit}
            disabled={selectedOptionIds.length === 0}
            className="min-h-[46px] flex-1 rounded-lg bg-[#7C3AED] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 sm:px-6 sm:text-sm dark:bg-[#9333EA] dark:hover:bg-[#7E22CE] dark:disabled:bg-zinc-800 dark:disabled:text-zinc-600"
          >
            {currentNum === totalNum ? 'Submit & finish' : 'Submit'}
          </button>
        </div>
      </footer>
    </div>
  );
}
