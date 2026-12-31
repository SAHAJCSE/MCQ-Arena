import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ClipboardPaste,
  FileText,
  Play,
  RotateCcw,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import type { Exam, ExamAttempt } from '../types';
import { formatFileSize } from '../lib/examEngine';
import { SAMPLE_PASTE_TEXT } from '../lib/sampleData';

interface HomeScreenProps {
  exams: Exam[];
  attempts: ExamAttempt[];
  interruptedAttempt: ExamAttempt | null;
  pasteModalOpen: boolean;
  isOnline: boolean;
  onOpenPaste: () => void;
  onClosePaste: () => void;
  onFileSelected: (files: File[]) => void;
  onPasteSubmit: (text: string, title: string, useAi: boolean) => void;
  onLoadSample: () => void;
  onResumeAttempt: (attemptId: string) => void;
  onDiscardAttempt: (attemptId: string) => void;
  onQuickRetake: (examId: string) => void;
  onViewHistory: () => void;
  uploadError: string | null;
  onClearUploadError: () => void;
}

export function HomeScreen({
  exams,
  interruptedAttempt,
  pasteModalOpen,
  isOnline,
  onOpenPaste,
  onClosePaste,
  onFileSelected,
  onPasteSubmit,
  onLoadSample,
  onResumeAttempt,
  onDiscardAttempt,
  onQuickRetake,
  onViewHistory,
  uploadError,
  onClearUploadError,
}: HomeScreenProps) {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [lastClicked, setLastClicked] = useState<'pdf' | 'doc' | 'paste' | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [pasteMethod, setPasteMethod] = useState<'local' | 'ai'>('local');
  const [pasteError, setPasteError] = useState<string | null>(null);

  const totalSelectedSize = selectedFiles.reduce((sum, f) => sum + f.size, 0);
  const latestExam = exams[0] ?? null;

  const handleFilesPicked = (fileList: FileList | null, source: 'pdf' | 'doc') => {
    setLastClicked(source);
    if (!fileList || fileList.length === 0) return;
    onClearUploadError();
    setSelectedFiles(Array.from(fileList));
  };

  const handleClearFiles = () => {
    setSelectedFiles([]);
    setLastClicked(null);
    onClearUploadError();
  };

  const handleStartExtraction = () => {
    if (selectedFiles.length === 0) return;
    const filesToProcess = [...selectedFiles];
    setSelectedFiles([]);
    setLastClicked(null);
    onFileSelected(filesToProcess);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onClearUploadError();
      setSelectedFiles(Array.from(e.dataTransfer.files));
      setLastClicked('pdf');
    }
  };

  const handlePasteFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteText.trim()) {
      setPasteError('Paste your questions and options before converting.');
      return;
    }
    setPasteError(null);
    const effectiveAi = isOnline && pasteMethod === 'ai';
    onPasteSubmit(pasteText, pasteTitle.trim() || 'Pasted Practice Set', effectiveAi);
    setPasteText('');
    setPasteTitle('');
    onClosePaste();
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full space-y-5">
        {!isOnline && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200"
          >
            <WifiOff className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
            <span>Offline mode — PDF, DOCX, TXT, CSV &amp; pasted notes run locally.</span>
          </div>
        )}

        {interruptedAttempt && (
          <section
            aria-label="Interrupted examination"
            className="flex items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 dark:border-[#3B82F6]/35 dark:bg-[#3B82F6]/15"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA]">
                Saved progress
              </p>
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {interruptedAttempt.examTitle}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label="Discard saved attempt"
                onClick={() => onDiscardAttempt(interruptedAttempt.id)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onResumeAttempt(interruptedAttempt.id)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] active:scale-[0.98]"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Resume
              </button>
            </div>
          </section>
        )}

        <section
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`w-full rounded-xl border p-6 shadow-xs transition-colors duration-150 sm:p-8 ${
            isDragging
              ? 'border-[#7C3AED] bg-[#F5F3FF] dark:border-[#A855F7] dark:bg-[#A855F7]/15'
              : 'border-slate-200 bg-white dark:border-zinc-800 dark:bg-[#14141A]'
          }`}
        >
          <div className="text-center">
            <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[28px] dark:text-white">
              Turn your notes into a{' '}
              <span className="text-[#7C3AED] dark:text-[#A855F7]">real exam</span>
            </h1>
            <p className="mx-auto mt-2.5 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
              Upload a PDF, doc, or paste notes with{' '}
              <strong className="font-semibold text-slate-900 dark:text-white">
                answers hidden
              </strong>{' '}
              until you submit.
            </p>
            <p className="mt-2 text-xs font-semibold text-slate-800 dark:text-zinc-200">
              No login required <span aria-hidden="true" className="mx-1 text-slate-300 dark:text-zinc-600">·</span> Works offline
            </p>
          </div>

          {uploadError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-xs leading-relaxed text-[#1E3A8A] dark:border-[#3B82F6]/35 dark:bg-[#3B82F6]/15 dark:text-[#BFDBFE]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]"
                aria-hidden="true"
              />
              <span className="flex-1">{uploadError}</span>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={onClearUploadError}
                className="text-[#2563EB] hover:text-[#1D4ED8] dark:text-[#93C5FD]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <input
            id="upload-pdf-input"
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="sr-only"
            onChange={(e) => {
              handleFilesPicked(e.target.files, 'pdf');
              e.target.value = '';
            }}
          />
          <input
            id="upload-doc-input"
            type="file"
            accept=".pdf,.docx,.txt,.csv,image/png,image/jpeg,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            multiple
            className="sr-only"
            onChange={(e) => {
              handleFilesPicked(e.target.files, 'doc');
              e.target.value = '';
            }}
          />

          {selectedFiles.length === 0 ? (
            <div className="mt-6 space-y-2.5">
              <label
                htmlFor="upload-pdf-input"
                data-tour="upload-pdf"
                onClick={() => setLastClicked('pdf')}
                className={`flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white transition-all duration-150 active:scale-[0.985] ${
                  lastClicked === 'pdf'
                    ? 'bg-[#6D28D9] ring-2 ring-[#C4B5FD] dark:bg-[#7E22CE] dark:ring-[#A855F7]/50'
                    : 'bg-[#7C3AED] hover:bg-[#6D28D9] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]'
                }`}
              >
                <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                Upload PDF
              </label>

              <label
                htmlFor="upload-doc-input"
                data-tour="upload-doc"
                onClick={() => setLastClicked('doc')}
                className={`flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-all duration-150 active:scale-[0.985] ${
                  lastClicked === 'doc'
                    ? 'border-[#2563EB] bg-[#DBEAFE] text-[#1D4ED8] dark:border-[#60A5FA] dark:bg-[#3B82F6]/25 dark:text-[#93C5FD]'
                    : 'border-[#BFDBFE] bg-white text-[#2563EB] hover:bg-[#EFF6FF] dark:border-[#3B82F6]/40 dark:bg-[#0B0B0F] dark:text-[#60A5FA] dark:hover:bg-[#3B82F6]/15'
                }`}
              >
                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                Upload document or image
              </label>

              <button
                type="button"
                data-tour="paste-text"
                onClick={() => {
                  setLastClicked('paste');
                  onOpenPaste();
                }}
                className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium transition-all duration-150 active:scale-[0.985] ${
                  lastClicked === 'paste'
                    ? 'border-[#7C3AED] bg-[#EDE9FE] text-[#6D28D9] dark:border-[#A855F7] dark:bg-[#A855F7]/20 dark:text-[#D8B4FE]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200 dark:hover:bg-zinc-900'
                }`}
              >
                <ClipboardPaste className="h-4 w-4 shrink-0" aria-hidden="true" />
                Paste text
              </button>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#DDD6FE] bg-[#EDE9FE] p-3.5 dark:border-[#A855F7]/35 dark:bg-[#A855F7]/20">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#7C3AED] text-white dark:bg-[#9333EA]">
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {selectedFiles.length === 1
                        ? selectedFiles[0].name
                        : `${selectedFiles.length} files selected`}
                    </p>
                    <p className="text-xs text-[#6D28D9] tabular-nums dark:text-[#D8B4FE]">
                      Selected · {formatFileSize(totalSelectedSize)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Clear selected file"
                  onClick={handleClearFiles}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleClearFiles}
                  className="min-h-[46px] flex-1 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 active:scale-[0.985] dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={handleStartExtraction}
                  className="inline-flex min-h-[46px] flex-[2] items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] active:scale-[0.985] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
                >
                  Convert &amp; extract
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          <p className="mt-5 text-center text-[11px] text-slate-500 dark:text-zinc-500">
            PDF · DOCX · TXT · CSV · JPG · PNG · WEBP
          </p>
        </section>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium">
          <button
            type="button"
            onClick={onLoadSample}
            className="text-[#7C3AED] transition-colors hover:text-[#6D28D9] dark:text-[#C084FC] dark:hover:text-white"
          >
            Try sample set (6 MCQs)
          </button>
          {latestExam && (
            <button
              type="button"
              onClick={() => onQuickRetake(latestExam.id)}
              className="inline-flex items-center gap-1 text-[#2563EB] transition-colors hover:text-[#1D4ED8] dark:text-[#60A5FA] dark:hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Retake last
            </button>
          )}
          {exams.length > 1 && (
            <button
              type="button"
              onClick={onViewHistory}
              className="text-slate-500 transition-colors hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
            >
              All saved
            </button>
          )}
        </div>
      </div>

      {pasteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="paste-modal-title"
          className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div className="animate-panel-in w-full max-w-xl rounded-t-xl border border-slate-200 bg-white p-6 shadow-xl sm:rounded-xl dark:border-zinc-800 dark:bg-[#14141A]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="paste-modal-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  Paste text
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                  Paste formatted MCQs with inline answers or a separate answer key.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close paste dialog"
                onClick={onClosePaste}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePasteFormSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="paste-title"
                  className="block text-xs font-medium text-slate-600 dark:text-zinc-400"
                >
                  Title
                </label>
                <input
                  id="paste-title"
                  type="text"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  placeholder="e.g., DBMS Practice"
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder-slate-400 focus:border-[#7C3AED] focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:placeholder-zinc-500 dark:focus:border-[#A855F7]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="paste-content"
                    className="block text-xs font-medium text-slate-600 dark:text-zinc-400"
                  >
                    Questions &amp; options
                  </label>
                  <div className="flex items-center gap-3">
                    {pasteText && (
                      <button
                        type="button"
                        onClick={() => {
                          setPasteText('');
                          setPasteError(null);
                        }}
                        className="text-xs font-medium text-[#2563EB] hover:underline dark:text-[#60A5FA]"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPasteText(SAMPLE_PASTE_TEXT);
                        if (!pasteTitle) setPasteTitle('CS Fundamentals Practice');
                        setPasteError(null);
                      }}
                      className="text-xs font-medium text-[#7C3AED] hover:underline dark:text-[#C084FC]"
                    >
                      Insert example
                    </button>
                  </div>
                </div>
                <textarea
                  id="paste-content"
                  rows={7}
                  value={pasteText}
                  onChange={(e) => {
                    setPasteText(e.target.value);
                    if (pasteError) setPasteError(null);
                  }}
                  placeholder={'1. Question text?\nA) Option 1\nB) Option 2\nAnswer: B'}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs leading-relaxed text-slate-900 placeholder-slate-400 focus:border-[#7C3AED] focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:placeholder-zinc-500 dark:focus:border-[#A855F7]"
                />
                {pasteError && (
                  <p className="mt-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                    {pasteError}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div
                  role="group"
                  aria-label="Extraction method"
                  className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-zinc-700 dark:bg-[#0B0B0F]"
                >
                  <button
                    type="button"
                    onClick={() => setPasteMethod('local')}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors ${
                      pasteMethod === 'local' || !isOnline
                        ? 'bg-white text-[#7C3AED] shadow-xs dark:bg-zinc-800 dark:text-[#C084FC]'
                        : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    Instant offline
                  </button>
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => setPasteMethod('ai')}
                    title={isOnline ? 'Use server AI extraction' : 'Requires internet'}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                      isOnline && pasteMethod === 'ai'
                        ? 'bg-white text-[#2563EB] shadow-xs dark:bg-zinc-800 dark:text-[#60A5FA]'
                        : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    Smart extract
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClosePaste}
                    className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-lg bg-[#7C3AED] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
                  >
                    Extract
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
