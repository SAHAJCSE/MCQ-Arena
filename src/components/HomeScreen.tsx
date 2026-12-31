import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ClipboardPaste,
  Clock,
  FileText,
  LayoutGrid,
  Play,
  RotateCw,
  Trash2,
  Upload,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import type { Exam, ExamAttempt } from '../types';
import { formatFileSize } from '../lib/examEngine';
import { SAMPLE_PASTE_TEXT } from '../lib/sampleData';
import { MiniGameArcade } from './MiniGameArcade';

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
  heroTitleHidden?: boolean;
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
  heroTitleHidden = false,
}: HomeScreenProps) {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [lastClicked, setLastClicked] = useState<'pdf' | 'doc' | 'paste' | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showOfflineDino, setShowOfflineDino] = useState(false);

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
    <main
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
      className={`relative flex w-full flex-1 flex-col items-center justify-center overflow-x-clip px-4 py-6 transition-colors sm:px-6 sm:py-7 ${
        isDragging ? 'bg-[#F5F3FF] dark:bg-[#7C3AED]/10' : ''
      }`}
    >
      <div className="relative z-10 w-full max-w-[440px] space-y-4">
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

        {uploadError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-xs leading-relaxed text-[#1E3A8A] dark:border-[#3B82F6]/35 dark:bg-[#3B82F6]/15 dark:text-[#BFDBFE]"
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

        {selectedFiles.length > 0 ? (
          <section
            aria-label="Confirm selected file"
            className="space-y-5 py-2"
          >
            <div className="relative rounded-3xl border border-[#DDD6FE] bg-[#F8F6FF] p-6 text-center shadow-[0_12px_32px_-20px_rgba(109,40,217,0.28)] sm:p-7 dark:border-[#A855F7]/30 dark:bg-[#14141C]">
              <button
                type="button"
                aria-label="Clear selected file"
                onClick={handleClearFiles}
                className="absolute right-3.5 top-3.5 inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#6D28D9] text-white shadow-[0_10px_24px_-10px_rgba(109,40,217,0.58)] dark:bg-[#7C3AED]">
                <FileText className="h-7 w-7" aria-hidden="true" />
              </div>

              <div className="mt-5">
                {selectedFiles.length === 1 ? (
                  <h1 className="break-words text-lg font-extrabold leading-snug tracking-tight text-slate-950 [overflow-wrap:anywhere] sm:text-xl dark:text-white">
                    {selectedFiles[0].name.split(/([_-])/).map((part, i) => (
                      <span key={i}>
                        {part}
                        {(part === '_' || part === '-') && <wbr />}
                      </span>
                    ))}
                  </h1>
                ) : (
                  <div className="space-y-2">
                    <h1 className="text-lg font-extrabold tracking-tight text-slate-950 sm:text-xl dark:text-white">
                      {selectedFiles.length} files selected
                    </h1>
                    <ul className="max-h-40 space-y-1.5 overflow-y-auto px-1 text-center">
                      {selectedFiles.map((file, idx) => (
                        <li
                          key={`${file.name}-${idx}`}
                          className="break-words text-sm font-semibold leading-snug text-slate-800 [overflow-wrap:anywhere] dark:text-zinc-100"
                        >
                          {file.name.split(/([_-])/).map((part, i) => (
                            <span key={i}>
                              {part}
                              {(part === '_' || part === '-') && <wbr />}
                            </span>
                          ))}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="mt-2 text-xs font-semibold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
                  {formatFileSize(totalSelectedSize)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleClearFiles}
                className="min-h-[52px] flex-1 rounded-2xl border-[1.5px] border-[#DDD6FE] bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-[#F5F3FF] active:scale-[0.985] dark:border-zinc-700 dark:bg-[#13131A] dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={handleStartExtraction}
                className="inline-flex min-h-[52px] flex-[2] items-center justify-center gap-2 rounded-2xl bg-[#6D28D9] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(109,40,217,0.58)] transition-colors hover:bg-[#5B21B6] active:scale-[0.985] dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]"
              >
                <span>Confirm</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        ) : (
          <>
            {!isOnline && (
              <div className="space-y-3">
                <div
                  role="status"
                  className="flex items-center justify-between gap-2.5 rounded-2xl border border-[#DDD6FE] bg-[#F5F3FF] px-4 py-2.5 text-xs font-medium text-[#5B21B6] dark:border-[#A855F7]/30 dark:bg-[#7C3AED]/15 dark:text-[#DDD6FE]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <WifiOff className="h-4 w-4 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
                    <span className="truncate">Offline mode — local files work.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowOfflineDino((v) => !v)}
                    className="shrink-0 rounded-full bg-[#6D28D9] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#5B21B6] dark:bg-[#7C3AED]"
                  >
                    {showOfflineDino ? 'Hide Games' : 'Play Games'}
                  </button>
                </div>
                {showOfflineDino && (
                  <div className="-mx-1.5 sm:mx-0">
                    <MiniGameArcade offlineMode />
                  </div>
                )}
              </div>
            )}

            {interruptedAttempt && (
              <section
                aria-label="Interrupted examination"
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 shadow-xs dark:border-[#3B82F6]/35 dark:bg-[#3B82F6]/15"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                    Saved progress
                  </p>
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {interruptedAttempt.examTitle}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label="Discard saved attempt"
                    onClick={() => onDiscardAttempt(interruptedAttempt.id)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onResumeAttempt(interruptedAttempt.id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] active:scale-[0.98]"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Resume
                  </button>
                </div>
              </section>
            )}

            {/* Centered Brand Hero (no logo mark on home page) */}
            <div className="text-center">
              <h1
                data-home-hero-title
                className={`font-display text-[36px] font-extrabold leading-[1.08] tracking-tight text-slate-950 sm:text-[42px] dark:text-white ${
                  heroTitleHidden ? 'opacity-0' : 'opacity-100'
                }`}
              >
                MCQ <span className="text-[#6D28D9] dark:text-[#A855F7]">Arena</span>
              </h1>

              <p className="mt-2 text-[15px] font-medium text-slate-500 sm:text-base dark:text-zinc-400">
                Turn your notes into a{' '}
                <strong className="font-bold text-[#6D28D9] dark:text-[#C084FC]">
                  real exam
                </strong>
              </p>

              <div className="mt-4 flex items-center justify-center gap-3 text-xs font-medium text-slate-500 dark:text-zinc-400">
                <span aria-hidden="true" className="h-px flex-1 bg-slate-200 dark:bg-zinc-800" />
                <span className="whitespace-nowrap">
                  Upload <span aria-hidden="true" className="mx-1 text-[#7C3AED] dark:text-[#A855F7]">·</span> Practice{' '}
                  <span aria-hidden="true" className="mx-1 text-[#7C3AED] dark:text-[#A855F7]">·</span> Score
                </span>
                <span aria-hidden="true" className="h-px flex-1 bg-slate-200 dark:bg-zinc-800" />
              </div>
            </div>

            {isDragging && (
              <div className="rounded-2xl border-2 border-dashed border-[#7C3AED] bg-white/90 px-4 py-3 text-center text-xs font-semibold text-[#6D28D9] dark:border-[#A855F7] dark:bg-[#14141A] dark:text-[#C4B5FD]">
                Drop your PDF, document, or image to extract questions
              </div>
            )}

            {/* Action Buttons Stack matching inspiration: Icon | Label */}
            <div className="space-y-3.5 pt-1">
              <label
                htmlFor="upload-pdf-input"
                data-tour="upload-pdf"
                onClick={() => setLastClicked('pdf')}
                className={`flex min-h-[54px] w-full cursor-pointer items-center justify-center rounded-full px-6 text-[15px] font-semibold text-white transition-all duration-150 active:scale-[0.985] ${
                  lastClicked === 'pdf'
                    ? 'bg-[#5B21B6] shadow-[0_12px_28px_-10px_rgba(109,40,217,0.68)] ring-2 ring-[#C4B5FD]'
                    : 'bg-[#6D28D9] shadow-[0_10px_24px_-10px_rgba(109,40,217,0.58)] hover:bg-[#5B21B6] dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]'
                }`}
              >
                <span className="inline-flex items-center gap-3.5">
                  <Upload className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span aria-hidden="true" className="h-5 w-px bg-white/40" />
                  <span className="whitespace-nowrap">Upload PDF</span>
                </span>
              </label>

              <label
                htmlFor="upload-doc-input"
                data-tour="upload-doc"
                onClick={() => setLastClicked('doc')}
                className={`flex min-h-[54px] w-full cursor-pointer items-center justify-center rounded-full border-[1.5px] px-6 text-[15px] font-semibold transition-all duration-150 active:scale-[0.985] ${
                  lastClicked === 'doc'
                    ? 'border-[#5B21B6] bg-[#F3EEFF] text-[#5B21B6] dark:border-[#C4B5FD] dark:bg-[#7C3AED]/20 dark:text-[#DDD6FE]'
                    : 'border-[#7C3AED] bg-white text-[#6D28D9] hover:bg-[#F5F3FF] dark:border-[#A855F7]/75 dark:bg-[#13131A] dark:text-[#C4B5FD] dark:hover:bg-[#7C3AED]/15'
                }`}
              >
                <span className="inline-flex items-center gap-3.5">
                  <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span aria-hidden="true" className="h-5 w-px bg-[#7C3AED]/30 dark:bg-[#A855F7]/35" />
                  <span className="whitespace-nowrap">Upload Document or Image</span>
                </span>
              </label>

              <button
                type="button"
                data-tour="paste-text"
                onClick={() => {
                  setLastClicked('paste');
                  onOpenPaste();
                }}
                className={`flex min-h-[54px] w-full items-center justify-center rounded-full border-[1.5px] px-6 text-[15px] font-semibold transition-all duration-150 active:scale-[0.985] ${
                  lastClicked === 'paste'
                    ? 'border-[#5B21B6] bg-[#F3EEFF] text-[#5B21B6] dark:border-[#C4B5FD] dark:bg-[#7C3AED]/20 dark:text-[#DDD6FE]'
                    : 'border-[#7C3AED] bg-white text-[#6D28D9] hover:bg-[#F5F3FF] dark:border-[#A855F7]/75 dark:bg-[#13131A] dark:text-[#C4B5FD] dark:hover:bg-[#7C3AED]/15'
                }`}
              >
                <span className="inline-flex items-center gap-3.5">
                  <ClipboardPaste className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span aria-hidden="true" className="h-5 w-px bg-[#7C3AED]/30 dark:bg-[#A855F7]/35" />
                  <span className="whitespace-nowrap">Paste Text</span>
                </span>
              </button>
            </div>

            {/* Multiple Formats Supported Banner */}
            <div className="pt-2">
              <div className="flex items-center gap-4 rounded-2xl bg-[#F2EDFF] px-5 py-3.5 dark:bg-[#7C3AED]/16">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E1D4FF] text-[#5B21B6] dark:bg-[#7C3AED]/30 dark:text-[#D8B4FE]">
                  <Zap className="h-5 w-5 fill-current" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-bold leading-snug tracking-tight text-[#14142B] dark:text-white">
                    Multiple Formats Supported
                  </p>
                  <p className="mt-0.5 text-[12.5px] font-medium leading-snug text-[#5A5F7D] sm:text-[13px] dark:text-zinc-300">
                    PDF, DOCX, TXT, CSV, JPG, PNG, WEBP
                  </p>
                </div>
              </div>

              {/* Quick Actions Row */}
              <div className="mt-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={onViewHistory}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl py-2 text-[12.5px] font-medium text-[#5A5F7D] transition-colors hover:text-[#6D28D9] sm:gap-2 sm:text-[13.5px] dark:text-zinc-300 dark:hover:text-[#C4B5FD]"
                >
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>History</span>
                </button>

                <span
                  aria-hidden="true"
                  className="h-5 w-px shrink-0 bg-[#E4E1F0] dark:bg-zinc-800"
                />

                <button
                  type="button"
                  onClick={onLoadSample}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl py-2 text-[12.5px] font-medium text-[#5A5F7D] transition-colors hover:text-[#6D28D9] sm:gap-2 sm:text-[13.5px] dark:text-zinc-300 dark:hover:text-[#C4B5FD]"
                >
                  <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Sample Set</span>
                </button>

                <span
                  aria-hidden="true"
                  className="h-5 w-px shrink-0 bg-[#E4E1F0] dark:bg-zinc-800"
                />

                <button
                  type="button"
                  disabled={!latestExam}
                  onClick={() => latestExam && onQuickRetake(latestExam.id)}
                  title={
                    latestExam
                      ? `Retake ${latestExam.title}`
                      : 'Complete an exam first to retake it'
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl py-2 text-[12.5px] font-medium text-[#5A5F7D] transition-colors hover:text-[#6D28D9] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:text-[#5A5F7D] sm:gap-2 sm:text-[13.5px] dark:text-zinc-300 dark:hover:text-[#C4B5FD] dark:disabled:hover:text-zinc-300"
                >
                  <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Retake Last</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {pasteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="paste-modal-title"
          className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div className="animate-panel-in w-full max-w-xl rounded-t-3xl border border-[#EDE9FE] bg-white p-6 shadow-xl sm:rounded-2xl dark:border-zinc-800 dark:bg-[#14141A]">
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-[#F5F3FF] hover:text-[#6D28D9] dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePasteFormSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="paste-title"
                  className="block text-xs font-semibold text-slate-600 dark:text-zinc-400"
                >
                  Title
                </label>
                <input
                  id="paste-title"
                  type="text"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  placeholder="e.g., DBMS Practice"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#E6DFFF] bg-[#F7F5FF] px-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:placeholder-zinc-500 dark:focus:border-[#A855F7]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="paste-content"
                    className="block text-xs font-semibold text-slate-600 dark:text-zinc-400"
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
                        className="text-xs font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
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
                      className="text-xs font-semibold text-[#6D28D9] hover:underline dark:text-[#C084FC]"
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
                  className="mt-1.5 w-full rounded-xl border border-[#E6DFFF] bg-[#F7F5FF] p-3.5 font-mono text-xs leading-relaxed text-slate-900 placeholder-slate-400 focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:placeholder-zinc-500 dark:focus:border-[#A855F7]"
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
                  className="inline-flex rounded-xl border border-[#E6DFFF] bg-[#F7F5FF] p-1 dark:border-zinc-700 dark:bg-[#0B0B0F]"
                >
                  <button
                    type="button"
                    onClick={() => setPasteMethod('local')}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                      pasteMethod === 'local' || !isOnline
                        ? 'bg-[#6D28D9] text-white shadow-xs dark:bg-[#7C3AED]'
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
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                      isOnline && pasteMethod === 'ai'
                        ? 'bg-[#6D28D9] text-white shadow-xs dark:bg-[#7C3AED]'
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
                    className="min-h-[42px] rounded-xl border border-[#E6DFFF] bg-white px-4 text-sm font-semibold text-slate-600 hover:bg-[#F7F5FF] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-xl bg-[#6D28D9] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#5B21B6] dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]"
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
