import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Cookie,
  Loader2,
  MessageSquare,
  RefreshCw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import type { ActiveExtractionState } from '../types';
import {
  loadCookieCount,
  loadCookiePreference,
  saveCookieCount,
  saveCookiePreference,
  saveFeedbackEntry,
  type CookiePreference,
} from '../lib/storage';

interface ProcessingScreenProps {
  state: ActiveExtractionState;
  canFallbackOffline: boolean;
  onRetry: () => void;
  onFallbackOffline: () => void;
  onBackHome: () => void;
}

interface MiniCard {
  id: string;
  tag: string;
  front: string;
  back: string;
}

const DECK_A: MiniCard[] = [
  {
    id: 'tip1',
    tag: 'Focus',
    front: 'Tap to reveal tip #1',
    back: 'Answer easy questions first to lock in momentum before tackling tricky ones.',
  },
  {
    id: 'tip2',
    tag: 'Memory',
    front: 'Tap to reveal tip #2',
    back: 'Testing yourself beats re-reading notes — hiding answers builds real recall.',
  },
  {
    id: 'tip3',
    tag: 'Pacing',
    front: 'Tap to reveal tip #3',
    back: 'Eliminate two obvious wrong choices first; your accuracy jumps immediately.',
  },
  {
    id: 'tip4',
    tag: 'Shortcut',
    front: 'Tap to reveal tip #4',
    back: 'During the exam, press A–D (or 1–4) to pick an option and Enter to submit.',
  },
];

const DECK_B: MiniCard[] = [
  {
    id: 'fact1',
    tag: 'Trivia',
    front: 'Quick question: HTTP 404?',
    back: 'Not Found — the server could not locate the requested resource.',
  },
  {
    id: 'fact2',
    tag: 'Trivia',
    front: 'Quick question: RAM vs ROM?',
    back: 'RAM is temporary working memory; ROM holds permanent startup instructions.',
  },
  {
    id: 'fact3',
    tag: 'Trivia',
    front: 'Quick question: O(log n)?',
    back: 'Binary search! It cuts the remaining search space in half every step.',
  },
  {
    id: 'fact4',
    tag: 'Reset',
    front: 'Take a 3-second breath',
    back: 'Inhale slowly, drop your shoulders — calm focus beats rushing every time.',
  },
];

const RATINGS = ['Fast', 'Clean', 'Helpful', 'Needs work'] as const;

export function ProcessingScreen({
  state,
  canFallbackOffline,
  onRetry,
  onFallbackOffline,
  onBackHome,
}: ProcessingScreenProps) {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [useAltDeck, setUseAltDeck] = useState(false);
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [taps, setTaps] = useState(0);

  const [cookieCount, setCookieCount] = useState<number>(() => loadCookieCount());
  const [cookieBounce, setCookieBounce] = useState(false);
  const [cookiePref, setCookiePref] = useState<CookiePreference>(() => loadCookiePreference());

  const [selectedRating, setSelectedRating] = useState<string>('');
  const [feedbackNote, setFeedbackNote] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  useEffect(() => {
    if (state.error) return;
    setElapsedSec(0);
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.fileName, state.error]);

  const deck = useAltDeck ? DECK_B : DECK_A;

  const handleToggleCard = (cardId: string) => {
    setTaps((n) => n + 1);
    setFlippedIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const handleShuffleDeck = () => {
    setUseAltDeck((v) => !v);
    setFlippedIds([]);
    setTaps((n) => n + 1);
  };

  const handleGrabCookie = () => {
    const next = cookieCount + 1;
    setCookieCount(next);
    saveCookieCount(next);
    setCookieBounce(false);
    window.requestAnimationFrame(() => setCookieBounce(true));
  };

  const handleCookiePref = (pref: 'accepted' | 'declined') => {
    setCookiePref(pref);
    saveCookiePreference(pref);
  };

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRating && !feedbackNote.trim()) return;
    saveFeedbackEntry({
      rating: selectedRating || 'Comment',
      note: feedbackNote.trim(),
      createdAt: new Date().toISOString(),
    });
    setFeedbackSent(true);
    setFeedbackNote('');
  };

  const progressPct = Math.round(Math.max(0, Math.min(100, state.progress)));
  const stepIndex = progressPct >= 75 ? 2 : progressPct >= 40 ? 1 : 0;
  const steps = ['Reading file', 'Separating MCQs', 'Hiding answers'];

  if (state.error) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7 dark:border-zinc-800 dark:bg-[#14141A]">
          <div className="flex items-center gap-2.5 text-[#2563EB] dark:text-[#60A5FA]">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h1 className="text-base font-bold text-slate-900 dark:text-white">
              Could not convert
            </h1>
          </div>
          <p className="mt-1 truncate text-xs text-slate-500 dark:text-zinc-400">
            {state.fileName}
          </p>
          <p
            role="alert"
            className="mt-4 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-sm leading-relaxed text-[#1E3A8A] dark:border-[#3B82F6]/35 dark:bg-[#3B82F6]/15 dark:text-[#BFDBFE]"
          >
            {state.error}
          </p>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            {canFallbackOffline && (
              <button
                type="button"
                onClick={onFallbackOffline}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-lg bg-[#7C3AED] px-4 text-sm font-semibold text-white hover:bg-[#6D28D9] dark:bg-[#9333EA]"
              >
                Use local parser
              </button>
            )}
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-4 text-sm font-semibold text-[#2563EB] hover:bg-[#EFF6FF] dark:border-[#3B82F6]/40 dark:bg-[#0B0B0F] dark:text-[#60A5FA] dark:hover:bg-[#3B82F6]/15"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to upload
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-6 sm:px-6">
      <div className="space-y-3.5">
        {/* Progress card */}
        <section
          aria-label="Conversion progress"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#14141A]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Loader2
                className="h-5 w-5 shrink-0 animate-spin text-[#7C3AED] dark:text-[#A855F7]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h1 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                  Converting your file
                </h1>
                <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                  {state.fileName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs tabular-nums">
              <span className="font-mono text-slate-500 dark:text-zinc-400">
                {elapsedSec}s
              </span>
              <button
                type="button"
                onClick={onBackHome}
                className="font-semibold text-slate-600 transition-colors hover:text-[#2563EB] dark:text-zinc-300 dark:hover:text-[#60A5FA]"
              >
                Cancel
              </button>
            </div>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="relative mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-800"
          >
            <div
              className="relative h-full origin-left overflow-hidden rounded-full bg-[#7C3AED] transition-transform duration-300 ease-out dark:bg-[#A855F7]"
              style={{
                transform: `scaleX(${Math.max(0.08, progressPct / 100)})`,
              }}
            >
              <span
                aria-hidden="true"
                className="animate-loader-shimmer absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent"
              />
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 text-xs tabular-nums">
            <span className="text-slate-600 dark:text-zinc-300">{state.stageLabel}</span>
            <span className="font-mono font-bold text-[#7C3AED] dark:text-[#C4B5FD]">
              {progressPct}%
            </span>
          </div>

          <ol className="mt-4 grid grid-cols-3 gap-2">
            {steps.map((label, idx) => {
              const done = idx < stepIndex;
              const active = idx === stepIndex;
              return (
                <li
                  key={label}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                    done
                      ? 'border-[#DDD6FE] bg-[#EDE9FE] text-[#6D28D9] dark:border-violet-900/60 dark:bg-violet-950/60 dark:text-[#C4B5FD]'
                      : active
                        ? 'border-[#BFDBFE] bg-blue-50 text-[#2563EB] dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-[#60A5FA]'
                        : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-zinc-800 dark:bg-[#0B0B0F] dark:text-zinc-500'
                  }`}
                >
                  {done ? (
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <span className="font-mono text-[10px]">{idx + 1}.</span>
                  )}
                  <span className="truncate">{label}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Interactive play area so the user never feels stuck */}
        <section
          aria-label="Play while converting"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#14141A]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles
                className="h-4 w-4 text-[#7C3AED] dark:text-[#C4B5FD]"
                aria-hidden="true"
              />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Don&apos;t feel stuck — press any card to play
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs tabular-nums">
              <span className="text-slate-500 dark:text-zinc-400">
                Flipped {flippedIds.length}/4 · {taps} taps
              </span>
              <button
                type="button"
                onClick={handleShuffleDeck}
                className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] bg-white px-2.5 py-1.5 font-semibold text-[#2563EB] transition-colors hover:bg-blue-50 dark:border-blue-900/60 dark:bg-[#0B0B0F] dark:text-[#60A5FA] dark:hover:bg-blue-950/50"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                Swap deck
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {deck.map((card) => {
              const isFlipped = flippedIds.includes(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  aria-pressed={isFlipped}
                  onClick={() => handleToggleCard(card.id)}
                  className={`flex min-h-[78px] flex-col items-start justify-between rounded-lg border p-3.5 text-left transition-colors active:scale-[0.985] ${
                    isFlipped
                      ? 'animate-card-pop border-[#7C3AED] bg-[#7C3AED] text-white dark:border-[#9333EA] dark:bg-[#6D28D9]'
                      : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-[#C4B5FD] hover:bg-violet-50 dark:border-zinc-800 dark:bg-[#0B0B0F] dark:text-zinc-100 dark:hover:bg-zinc-900'
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
                      isFlipped
                        ? 'text-violet-200'
                        : 'text-[#2563EB] dark:text-[#60A5FA]'
                    }`}
                  >
                    {card.tag}
                  </span>
                  <span
                    className={`mt-2 text-xs leading-relaxed sm:text-[13px] ${
                      isFlipped
                        ? 'font-medium text-white'
                        : 'font-semibold text-slate-800 dark:text-zinc-100'
                    }`}
                  >
                    {isFlipped ? card.back : card.front}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Cookies & Feedback row */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section
            aria-label="Cookies and local preferences"
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#14141A]"
          >
            <div>
              <div className="flex items-center gap-2">
                <Cookie
                  className={`h-4 w-4 text-[#7C3AED] dark:text-[#C4B5FD] ${
                    cookieBounce ? 'animate-cookie-bounce' : ''
                  }`}
                  onAnimationEnd={() => setCookieBounce(false)}
                  aria-hidden="true"
                />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Grab a cookie?
                </h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                Tap for a quick snack break, or choose whether to keep local preferences
                for offline exams.
              </p>
            </div>

            <div className="mt-3.5 space-y-2">
              <button
                type="button"
                onClick={handleGrabCookie}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] active:scale-[0.98] sm:w-auto dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
              >
                <Cookie className="h-3.5 w-3.5" aria-hidden="true" />
                Grab cookie ({cookieCount})
              </button>

              {cookiePref === null ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCookiePref('accepted')}
                    className="min-h-[34px] flex-1 whitespace-nowrap rounded-lg border border-[#BFDBFE] bg-blue-50 px-3 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-blue-100 sm:flex-none dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-[#60A5FA]"
                  >
                    Accept local save
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCookiePref('declined')}
                    className="min-h-[34px] flex-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 sm:flex-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    Decline
                  </button>
                </div>
              ) : (
                <p className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                  {cookiePref === 'accepted'
                    ? 'Local save enabled.'
                    : 'Using session only.'}
                </p>
              )}
            </div>
          </section>

          <section
            aria-label="Quick feedback"
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#14141A]"
          >
            <div>
              <div className="flex items-center gap-2">
                <MessageSquare
                  className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]"
                  aria-hidden="true"
                />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Quick feedback
                </h2>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-zinc-400">
                How is the experience so far?
              </p>
            </div>

            {feedbackSent ? (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3.5 py-3 text-xs font-semibold text-[#6D28D9] dark:border-violet-900/60 dark:bg-violet-950/45 dark:text-[#C4B5FD]">
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                Thanks! Your feedback was saved locally.
              </div>
            ) : (
              <form onSubmit={handleSubmitFeedback} className="mt-3.5 space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {RATINGS.map((label) => {
                    const active = selectedRating === label;
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setSelectedRating(active ? '' : label)}
                        className={`min-h-[32px] rounded-md border px-2.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#2563EB] bg-[#2563EB] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-[#BFDBFE] hover:bg-blue-50 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-300 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={feedbackNote}
                    onChange={(e) => setFeedbackNote(e.target.value)}
                    placeholder="Optional note..."
                    className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder-slate-400 focus:border-[#7C3AED] focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:placeholder-zinc-500 dark:focus:border-[#A855F7]"
                  />
                  <button
                    type="submit"
                    disabled={!selectedRating && !feedbackNote.trim()}
                    className="min-h-[36px] shrink-0 rounded-lg bg-[#7C3AED] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#9333EA]"
                  >
                    Send
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
