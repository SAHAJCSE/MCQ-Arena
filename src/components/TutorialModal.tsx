import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';

interface TutorialModalProps {
  onClose: () => void;
}

interface SpotlightStep {
  id: string;
  selector: string;
  title: string;
  description: string;
  badgeText: string;
}

const STEPS: SpotlightStep[] = [
  {
    id: 'upload-pdf',
    selector: '[data-tour="upload-pdf"]',
    title: 'Upload PDF',
    badgeText: 'Highlighted: Upload PDF',
    description:
      'Tap this button to upload any study PDF. Text PDFs convert right on your device offline, and scanned PDFs use smart extraction when online.',
  },
  {
    id: 'upload-doc',
    selector: '[data-tour="upload-doc"]',
    title: 'Upload document or image',
    badgeText: 'Highlighted: Document',
    description:
      'Import Word (.docx), TXT, or CSV files offline, or upload screenshots of question sheets to turn them into a practice exam.',
  },
  {
    id: 'paste-text',
    selector: '[data-tour="paste-text"]',
    title: 'Paste text',
    badgeText: 'Highlighted: Paste text',
    description:
      'Paste MCQs directly with inline answers or a separate answer key. Works instantly offline with no login required.',
  },
  {
    id: 'history',
    selector: '[data-tour="history"]',
    title: 'History (all records)',
    badgeText: 'Highlighted border: History',
    description:
      'This History button shows all your saved exam records, past scores, in-progress attempts, and retakes stored locally on your device.',
  },
  {
    id: 'theme-toggle',
    selector: '[data-tour="theme-toggle"]',
    title: 'Dark / Light mode',
    badgeText: 'Highlighted: Theme',
    description:
      'Switch between light and dark mode anytime. Tap the ? icon next to it whenever you want to replay this guide.',
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const HIGHLIGHT_PAD = 6;
const VIEWPORT_MARGIN = 12;
const TOOLTIP_WIDTH = 310;

export function TutorialModal({ onClose }: TutorialModalProps) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [vp, setVp] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  const step = STEPS[index];
  const isFirst = index === 0;
  const isLast = index === STEPS.length - 1;

  const measureTarget = useCallback(() => {
    const el = document.querySelector<HTMLElement>(step.selector);
    setVp({ w: window.innerWidth, h: window.innerHeight });
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [step.selector]);

  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>(step.selector);
    if (el) {
      el.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' });
    }
    measureTarget();
    const raf = window.requestAnimationFrame(measureTarget);
    return () => window.cancelAnimationFrame(raf);
  }, [step.selector, measureTarget]);

  useEffect(() => {
    const handleUpdate = () => measureTarget();
    window.addEventListener('resize', handleUpdate);
    window.addEventListener('scroll', handleUpdate, true);
    return () => {
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('scroll', handleUpdate, true);
    };
  }, [measureTarget]);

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

  const boxTop = rect ? Math.max(4, rect.top - HIGHLIGHT_PAD) : 0;
  const boxLeft = rect ? Math.max(4, rect.left - HIGHLIGHT_PAD) : 0;
  const boxWidth = rect ? Math.min(vp.w - boxLeft - 4, rect.width + HIGHLIGHT_PAD * 2) : 0;
  const boxHeight = rect ? Math.min(vp.h - boxTop - 4, rect.height + HIGHLIGHT_PAD * 2) : 0;

  const actualCardW = Math.min(TOOLTIP_WIDTH, vp.w - VIEWPORT_MARGIN * 2);
  const spaceBelow = rect ? vp.h - (boxTop + boxHeight) : vp.h;
  const placeAbove = rect ? spaceBelow < 215 && boxTop > 220 : false;

  const tooltipLeft = rect
    ? Math.max(
        VIEWPORT_MARGIN,
        Math.min(vp.w - actualCardW - VIEWPORT_MARGIN, boxLeft + boxWidth / 2 - actualCardW / 2)
      )
    : Math.max(VIEWPORT_MARGIN, (vp.w - actualCardW) / 2);

  const tooltipTop = rect
    ? placeAbove
      ? Math.max(VIEWPORT_MARGIN, boxTop - 196)
      : Math.min(vp.h - 210, boxTop + boxHeight + 14)
    : Math.max(VIEWPORT_MARGIN, (vp.h - 210) / 2);

  const arrowLeft = rect
    ? Math.max(18, Math.min(actualCardW - 26, boxLeft + boxWidth / 2 - tooltipLeft - 6))
    : actualCardW / 2 - 6;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-step-title"
      className="fixed inset-0 z-50"
    >
      {/* Backdrop & spotlight cutout */}
      {rect ? (
        <>
          <div
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 bg-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-xl border-[3px] border-black shadow-[0_0_0_9999px_rgba(15,23,42,0.58)] transition-all duration-200 ease-out dark:border-white dark:shadow-[0_0_0_9999px_rgba(0,0,0,0.72)]"
            style={{
              top: boxTop,
              left: boxLeft,
              width: boxWidth,
              height: boxHeight,
            }}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/60"
        />
      )}

      {/* Attached coachmark callout card */}
      <div
        key={step.id}
        className="animate-panel-in fixed z-10 rounded-xl border-2 border-black bg-white p-4 text-slate-900 shadow-lg dark:border-zinc-200 dark:bg-[#14141A] dark:text-zinc-100"
        style={{
          top: tooltipTop,
          left: tooltipLeft,
          width: actualCardW,
        }}
      >
        {rect && (
          <span
            aria-hidden="true"
            className={`absolute h-3 w-3 rotate-45 border-black bg-white dark:border-zinc-200 dark:bg-[#14141A] ${
              placeAbove
                ? '-bottom-[7px] border-r-2 border-b-2'
                : '-top-[7px] border-t-2 border-l-2'
            }`}
            style={{ left: arrowLeft }}
          />
        )}

        <div className="flex items-start justify-between gap-2">
          <p className="font-mono text-[11px] font-semibold text-[#7C3AED] dark:text-[#C4B5FD]">
            {index + 1} / {STEPS.length} · {step.badgeText}
          </p>
          <button
            type="button"
            aria-label="Close tutorial"
            onClick={onClose}
            className="-mt-1 -mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h2
          id="tutorial-step-title"
          className="mt-1.5 text-base font-bold tracking-tight text-slate-900 dark:text-white"
        >
          {step.title}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
          {step.description}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-zinc-800">
          {isFirst ? (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[34px] rounded-md px-2 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
            >
              Skip
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
          )}

          <div className="flex items-center gap-1" aria-hidden="true">
            {STEPS.map((s, i) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  i === index
                    ? 'w-4 bg-black dark:bg-white'
                    : 'w-1.5 bg-slate-200 dark:bg-zinc-700'
                }`}
              />
            ))}
          </div>

          {!isLast ? (
            <button
              type="button"
              onClick={() => setIndex((i) => Math.min(STEPS.length - 1, i + 1))}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-black px-3 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
            >
              Next
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[34px] items-center rounded-md bg-[#7C3AED] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
