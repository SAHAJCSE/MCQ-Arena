import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckSquare,
  ClipboardPaste,
  FileText,
  Upload,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface TutorialModalProps {
  onClose: () => void;
}

interface TutorialStep {
  id: string;
  label: string;
  title: string;
  description: string;
  controlHint: string;
  icon: typeof Upload;
  accent: 'violet' | 'blue';
}

const STEPS: TutorialStep[] = [
  {
    id: 'upload-pdf',
    label: 'Step 1 of 4',
    title: 'Upload PDF',
    description:
      'Choose any study PDF containing MCQs and answers. It converts the file into readable plain text and pulls out questions with answers kept hidden.',
    controlHint: 'Primary button: Upload PDF',
    icon: Upload,
    accent: 'violet',
  },
  {
    id: 'upload-doc',
    label: 'Step 2 of 4',
    title: 'Upload document or image',
    description:
      'Have Word files (.docx), text/CSV sheets, or screenshots of question pages? Use this button to import them into the same exam format.',
    controlHint: 'Secondary button: Upload document or image',
    icon: FileText,
    accent: 'blue',
  },
  {
    id: 'paste-review',
    label: 'Step 3 of 4',
    title: 'Paste text & review',
    description:
      'Paste questions directly if you do not have a file. On the next screen, check the Extracted text tab, edit any question, and clear duplicates before starting.',
    controlHint: 'Button: Paste text  ·  Tab: Extracted text',
    icon: ClipboardPaste,
    accent: 'violet',
  },
  {
    id: 'take-exam',
    label: 'Step 4 of 4',
    title: 'Take exam & Clear',
    description:
      'Answer one question at a time with answers hidden until the end. Tap any option to see your selection highlight, use Clear to unselect, and Submit to lock and move forward.',
    controlHint: 'Buttons: Clear  ·  Submit',
    icon: CheckSquare,
    accent: 'blue',
  },
];

export function TutorialModal({ onClose }: TutorialModalProps) {
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const Icon = step.icon;
  const isFirst = index === 0;
  const isLast = index === STEPS.length - 1;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setIndex((i) => Math.min(STEPS.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-title"
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
    >
      <div className="animate-panel-in w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-[#14141A]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-zinc-800">
          <BrandLogo variant="navbar" />
          <button
            type="button"
            aria-label="Close tutorial"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div key={step.id} className="animate-step-in px-6 pt-6 pb-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-medium text-slate-500 tabular-nums dark:text-zinc-400">
              {step.label}
            </span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {STEPS.map((s, i) => (
                <span
                  key={s.id}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    i === index
                      ? 'w-5 bg-[#7C3AED] dark:bg-[#A855F7]'
                      : 'w-1.5 bg-slate-200 dark:bg-zinc-700'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                step.accent === 'violet'
                  ? 'border-[#7C3AED]/25 bg-[#F5F3FF] text-[#7C3AED] dark:border-[#A855F7]/30 dark:bg-[#A855F7]/10 dark:text-[#C084FC]'
                  : 'border-[#2563EB]/25 bg-[#EFF6FF] text-[#2563EB] dark:border-[#3B82F6]/30 dark:bg-[#3B82F6]/10 dark:text-[#60A5FA]'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2
              id="tutorial-title"
              className="text-xl font-bold tracking-tight text-slate-900 dark:text-white"
            >
              {step.title}
            </h2>
          </div>

          <p className="mt-3.5 text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
            {step.description}
          </p>

          <p className="mt-4 border-t border-slate-100 pt-3 font-mono text-xs text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
            {step.controlHint}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-900/50">
          {isFirst ? (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-lg px-3 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
            >
              Skip
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
          )}

          {!isLast ? (
            <button
              type="button"
              onClick={() => setIndex((i) => Math.min(STEPS.length - 1, i + 1))}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] active:scale-[0.98] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
            >
              Next
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] active:scale-[0.98] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
            >
              Get started
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
