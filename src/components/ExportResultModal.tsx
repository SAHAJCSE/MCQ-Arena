import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Moon,
  Share2,
  Sun,
  X,
} from 'lucide-react';
import type { ExamAttempt, Question } from '../types';
import { buildExportSummary } from '../lib/exportMetrics';
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  canNativeShareFiles,
  downloadResultPdf,
  downloadResultPng,
  renderResultCardToCanvas,
  shareResultPng,
  type CardTheme,
} from '../lib/resultExporter';

interface ExportResultModalProps {
  open: boolean;
  attempt: ExamAttempt;
  questionsById?: Map<string, Question>;
  defaultTheme: CardTheme;
  defaultParticipantName?: string;
  onClose: () => void;
}

export function ExportResultModal({
  open,
  attempt,
  questionsById,
  defaultTheme,
  defaultParticipantName,
  onClose,
}: ExportResultModalProps) {
  const [cardTheme, setCardTheme] = useState<CardTheme>(defaultTheme);
  const [participantName, setParticipantName] = useState(
    defaultParticipantName || attempt.challengeDisplayName || ''
  );
  const [includeBreakdown, setIncludeBreakdown] = useState(true);
  const [busyAction, setBusyAction] = useState<'pdf' | 'png' | 'share' | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const supportsFileShare = useMemo(() => canNativeShareFiles(), []);

  useEffect(() => {
    if (!open) return;
    setCardTheme(defaultTheme);
    setParticipantName(defaultParticipantName || attempt.challengeDisplayName || '');
    setStatusMessage(null);
  }, [open, defaultTheme, defaultParticipantName, attempt.challengeDisplayName, attempt.id]);

  const summary = useMemo(() => {
    if (!attempt.result) return null;
    return buildExportSummary(attempt, {
      questionsById,
      participantName,
    });
  }, [attempt, questionsById, participantName]);

  // Draw live preview card onto canvas whenever summary/theme changes
  useEffect(() => {
    if (!open || !summary || !canvasRef.current) return;
    const canvas = canvasRef.current;
    let cancelled = false;

    const draw = () => {
      if (cancelled || !canvasRef.current) return;
      renderResultCardToCanvas(canvas, summary, cardTheme, 1.5);
    };

    draw();
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(draw);
    }

    return () => {
      cancelled = true;
    };
  }, [open, summary, cardTheme]);

  // Close cleanly on Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !summary) return null;

  const hasBreakdown = summary.breakdownRows.length > 0;
  const dateIso = attempt.submittedAt ?? attempt.startedAt;

  const handleDownloadPdf = async () => {
    setBusyAction('pdf');
    setStatusMessage(null);
    try {
      const filename = await downloadResultPdf(summary, {
        includeBreakdown: hasBreakdown && includeBreakdown,
        dateIso,
      });
      setStatusMessage({ tone: 'success', text: `Saved ${filename}` });
    } catch (err) {
      setStatusMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not generate PDF summary.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPng = async () => {
    setBusyAction('png');
    setStatusMessage(null);
    try {
      const filename = await downloadResultPng(summary, cardTheme, dateIso);
      setStatusMessage({ tone: 'success', text: `Saved ${filename}` });
    } catch (err) {
      setStatusMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not generate image card.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareImage = async () => {
    setBusyAction('share');
    setStatusMessage(null);
    try {
      const outcome = await shareResultPng(summary, cardTheme, dateIso);
      setStatusMessage({
        tone: 'success',
        text: outcome === 'shared' ? 'Ready to share your result card.' : 'Image saved for sharing.',
      });
    } catch (err) {
      setStatusMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Could not share image card.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-panel-in flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-zinc-800 dark:bg-[#13131A]">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6 dark:border-zinc-800">
          <div>
            <h2
              id="export-modal-title"
              className="text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100"
            >
              Export results
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              Download a PDF summary or a formatted image card to save or share.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close export dialog"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Live Formatted Image Card Preview */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8F7FC] dark:border-zinc-800 dark:bg-[#0B0B0F]">
            <canvas
              ref={canvasRef}
              width={CARD_WIDTH}
              height={CARD_HEIGHT}
              data-testid="export-card-preview"
              aria-label={`Preview card for ${summary.examTitle}: ${summary.scoreLabel}, ${summary.accuracyLabel} accuracy`}
              className="block h-auto w-full"
            />
          </div>

          {/* Options Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <label
                htmlFor="export-participant-name"
                className="block text-xs font-semibold text-slate-700 dark:text-zinc-300"
              >
                Your name (optional)
              </label>
              <input
                id="export-participant-name"
                type="text"
                maxLength={48}
                value={participantName}
                onChange={(e) => setParticipantName(e.target.value)}
                placeholder="Shown on the card and PDF"
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#7C3AED] focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-[#A855F7]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Card style
              </span>
              <div
                role="group"
                aria-label="Image card theme"
                className="mt-1.5 inline-flex min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-100 p-1 sm:w-auto dark:border-zinc-700 dark:bg-[#0B0B0F]"
              >
                <button
                  type="button"
                  aria-pressed={cardTheme === 'light'}
                  onClick={() => setCardTheme('light')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors sm:flex-none ${
                    cardTheme === 'light'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  Light
                </button>
                <button
                  type="button"
                  aria-pressed={cardTheme === 'dark'}
                  onClick={() => setCardTheme('dark')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors sm:flex-none ${
                    cardTheme === 'dark'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  Dark
                </button>
              </div>
            </div>
          </div>

          {hasBreakdown && (
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={includeBreakdown}
                onChange={(e) => setIncludeBreakdown(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-[#7C3AED] dark:border-zinc-600"
              />
              <span>
                Include question-by-question breakdown in PDF ({summary.breakdownRows.length}{' '}
                questions)
              </span>
            </label>
          )}

          {statusMessage && (
            <p
              role={statusMessage.tone === 'error' ? 'alert' : 'status'}
              className={`flex items-center gap-2 text-xs font-semibold ${
                statusMessage.tone === 'success'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {statusMessage.tone === 'success' && (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{statusMessage.text}</span>
            </p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col gap-2.5 border-t border-slate-200 bg-slate-50/70 px-5 py-4 pb-safe sm:flex-row sm:items-center sm:justify-end sm:px-6 dark:border-zinc-800 dark:bg-[#0B0B0F]/60">
          {supportsFileShare && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleShareImage()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-55 sm:mr-auto dark:border-zinc-700 dark:bg-[#13131A] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {busyAction === 'share' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Share2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="whitespace-nowrap">Share Card</span>
            </button>
          )}

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleDownloadPng()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-5 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 active:scale-[0.99] disabled:opacity-55 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
          >
            {busyAction === 'png' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="whitespace-nowrap">Download PNG</span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] active:scale-[0.99] disabled:opacity-55 dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
          >
            {busyAction === 'pdf' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileText className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="whitespace-nowrap">Download PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
