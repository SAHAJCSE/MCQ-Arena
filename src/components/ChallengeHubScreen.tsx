import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Link2,
  Loader2,
  LogIn,
  LogOut,
  Plus,
  Trash2,
  Trophy,
  Upload,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import type { ChallengeRoom, Exam, OrderMode } from '../types';
import {
  buildChallengeShareUrl,
  formatTimeRemaining,
  MAX_CHALLENGE_QUESTIONS,
  normalizeChallengeCode,
} from '../lib/challengeUtils';
import {
  closeChallengeRoom,
  deleteChallengeRoom,
  fetchMyChallenges,
  type CreateChallengeInput,
} from '../lib/challengeService';
import { formatAuthError, signInWithGoogle, signOutUser } from '../lib/firebase';
import { formatScore } from '../lib/examEngine';
import { buildSamplePack } from '../lib/sampleData';

const SAMPLE_OPTION_ID = '__sample_set__';

interface ChallengeHubScreenProps {
  user: User | null;
  authReady: boolean;
  isOnline: boolean;
  exams: Exam[];
  creatingChallenge: boolean;
  onJoinCode: (code: string) => void;
  onCreateChallenge: (input: Omit<CreateChallengeInput, 'creatorName'>) => Promise<boolean>;
  onGoUpload: () => void;
}

export function ChallengeHubScreen({
  user,
  authReady,
  isOnline,
  exams,
  creatingChallenge,
  onJoinCode,
  onCreateChallenge,
  onGoUpload,
}: ChallengeHubScreenProps) {
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showHostModal, setShowHostModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  // Host challenge details form state
  const samplePack = useMemo(() => buildSamplePack(), []);
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    exams[0]?.id ?? SAMPLE_OPTION_ID
  );
  const [hostTitle, setHostTitle] = useState<string>(
    exams[0]?.title ?? 'CS Fundamentals Challenge'
  );
  const [hostQuestionCount, setHostQuestionCount] = useState<number>(
    exams[0]
      ? Math.min(exams[0].totalQuestions, exams[0].questions.length, MAX_CHALLENGE_QUESTIONS)
      : samplePack.questions.length
  );
  const [hostPositiveMarks, setHostPositiveMarks] = useState<number>(
    exams[0]?.positiveMarks ?? 1
  );
  const [hostNegativeMarks, setHostNegativeMarks] = useState<number>(
    exams[0]?.negativeMarks ?? 0
  );
  const [hostQuestionOrder, setHostQuestionOrder] = useState<OrderMode>(
    exams[0]?.questionOrder ?? 'original'
  );
  const [hostOptionOrder, setHostOptionOrder] = useState<OrderMode>(
    exams[0]?.optionOrder ?? 'original'
  );
  const [hostTimerEnabled, setHostTimerEnabled] = useState<boolean>(
    Boolean(exams[0]?.durationSeconds && exams[0].durationSeconds > 0)
  );
  const [hostTimerMinutes, setHostTimerMinutes] = useState<number>(
    exams[0]?.durationSeconds && exams[0].durationSeconds > 0
      ? Math.max(1, Math.round(exams[0].durationSeconds / 60))
      : 10
  );
  const [hostFormError, setHostFormError] = useState<string | null>(null);

  const [myChallenges, setMyChallenges] = useState<ChallengeRoom[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeSource = useMemo(() => {
    if (selectedSourceId === SAMPLE_OPTION_ID) {
      return {
        title: 'CS Fundamentals Challenge',
        questions: samplePack.questions,
        defaultCount: samplePack.questions.length,
        positiveMarks: 1,
        negativeMarks: 0,
        questionOrder: 'original' as OrderMode,
        optionOrder: 'original' as OrderMode,
        durationSeconds: 0,
      };
    }
    const exam = exams.find((e) => e.id === selectedSourceId) ?? exams[0];
    if (!exam) {
      return {
        title: 'CS Fundamentals Challenge',
        questions: samplePack.questions,
        defaultCount: samplePack.questions.length,
        positiveMarks: 1,
        negativeMarks: 0,
        questionOrder: 'original' as OrderMode,
        optionOrder: 'original' as OrderMode,
        durationSeconds: 0,
      };
    }
    return {
      title: exam.title,
      questions: exam.questions,
      defaultCount: Math.min(exam.totalQuestions, exam.questions.length, MAX_CHALLENGE_QUESTIONS),
      positiveMarks: exam.positiveMarks,
      negativeMarks: exam.negativeMarks,
      questionOrder: exam.questionOrder,
      optionOrder: exam.optionOrder,
      durationSeconds: exam.durationSeconds ?? 0,
    };
  }, [exams, samplePack.questions, selectedSourceId]);

  const maxAvailableQuestions = Math.max(
    1,
    Math.min(
      MAX_CHALLENGE_QUESTIONS,
      activeSource.questions.filter(
        (q) => q.options.length >= 2 && q.correctOptionIds.length > 0
      ).length || activeSource.questions.length
    )
  );

  // Sync default form values when changing the selected source
  const applySourceDefaults = (sourceId: string) => {
    setSelectedSourceId(sourceId);
    setHostFormError(null);
    if (sourceId === SAMPLE_OPTION_ID) {
      setHostTitle('CS Fundamentals Challenge');
      setHostQuestionCount(samplePack.questions.length);
      setHostPositiveMarks(1);
      setHostNegativeMarks(0);
      setHostQuestionOrder('original');
      setHostOptionOrder('original');
      setHostTimerEnabled(false);
      setHostTimerMinutes(10);
      return;
    }
    const exam = exams.find((e) => e.id === sourceId);
    if (!exam) return;
    setHostTitle(exam.title);
    setHostQuestionCount(
      Math.max(
        1,
        Math.min(exam.totalQuestions, exam.questions.length, MAX_CHALLENGE_QUESTIONS)
      )
    );
    setHostPositiveMarks(exam.positiveMarks);
    setHostNegativeMarks(exam.negativeMarks);
    setHostQuestionOrder(exam.questionOrder);
    setHostOptionOrder(exam.optionOrder);
    const hasTimer = Boolean(exam.durationSeconds && exam.durationSeconds > 0);
    setHostTimerEnabled(hasTimer);
    setHostTimerMinutes(
      hasTimer ? Math.max(1, Math.round((exam.durationSeconds ?? 600) / 60)) : 10
    );
  };

  useEffect(() => {
    if (exams.length > 0 && selectedSourceId !== SAMPLE_OPTION_ID && !exams.some((e) => e.id === selectedSourceId)) {
      applySourceDefaults(exams[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exams]);

  useEffect(() => {
    if (!authReady || !user || !isOnline) {
      setMyChallenges([]);
      return;
    }
    let cancelled = false;
    setLoadingList(true);
    setListError(null);
    fetchMyChallenges()
      .then((rooms) => {
        if (!cancelled) setMyChallenges(rooms);
      })
      .catch((err) => {
        if (!cancelled) {
          setListError(
            err instanceof Error ? 'Could not load your challenges right now.' : 'Load failed.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user, isOnline]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowLoginModal(false);
        setShowHostModal(false);
        setShowJoinModal(false);
      }
    };
    if (showLoginModal || showHostModal || showJoinModal) {
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
  }, [showLoginModal, showHostModal, showJoinModal]);

  const handleClickHost = () => {
    setAuthError(null);
    setHostFormError(null);
    if (!user) {
      setShowLoginModal(true);
      return;
    }
    if (exams.length > 0 && selectedSourceId === SAMPLE_OPTION_ID) {
      applySourceDefaults(exams[0].id);
    }
    setShowHostModal(true);
  };

  const handleClickJoin = () => {
    setJoinError(null);
    setShowJoinModal(true);
  };

  const handleSignInFromPopup = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const signedIn = await signInWithGoogle();
      if (signedIn) {
        setShowLoginModal(false);
        if (exams.length > 0 && selectedSourceId === SAMPLE_OPTION_ID) {
          applySourceDefaults(exams[0].id);
        }
        setShowHostModal(true);
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleHostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = hostTitle.trim();
    if (!trimmedTitle) {
      setHostFormError('Please enter a title for your challenge.');
      return;
    }
    const eligible = activeSource.questions.filter(
      (q) => q.options.length >= 2 && q.correctOptionIds.length > 0
    );
    if (eligible.length === 0) {
      setHostFormError('This set has no questions with marked answers.');
      return;
    }
    setHostFormError(null);

    const safeCount = Math.max(1, Math.min(maxAvailableQuestions, Math.floor(hostQuestionCount) || 1));
    const safePositive = Math.max(0.1, Number(hostPositiveMarks) || 1);
    const safeNegative = Math.max(0, Number(hostNegativeMarks) || 0);
    const safeDurationSeconds = hostTimerEnabled
      ? Math.max(60, Math.round((Number(hostTimerMinutes) || 10) * 60))
      : undefined;

    const ok = await onCreateChallenge({
      title: trimmedTitle,
      questions: eligible,
      questionCount: safeCount,
      positiveMarks: safePositive,
      negativeMarks: safeNegative,
      durationSeconds: safeDurationSeconds,
      questionOrder: hostQuestionOrder,
      optionOrder: hostOptionOrder,
    });

    if (ok) {
      setShowHostModal(false);
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeChallengeCode(joinInput);
    if (!code) {
      setJoinError('Enter a valid 6-character challenge code or invite link.');
      return;
    }
    setJoinError(null);
    setShowJoinModal(false);
    setJoinInput('');
    onJoinCode(code);
  };

  const handleCopyShareLink = async (code: string) => {
    try {
      await navigator.clipboard.writeText(buildChallengeShareUrl(code));
      setCopiedId(code);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCloseRoom = async (code: string) => {
    try {
      await closeChallengeRoom(code);
      setMyChallenges((prev) =>
        prev.map((room) => (room.challengeId === code ? { ...room, status: 'closed' } : room))
      );
    } catch {
      setListError('Could not close that challenge.');
    }
  };

  const handleDeleteRoom = async (code: string) => {
    try {
      await deleteChallengeRoom(code);
      setMyChallenges((prev) => prev.filter((room) => room.challengeId !== code));
    } catch {
      setListError('Could not delete that challenge.');
    }
  };

  return (
    <main className="relative flex w-full flex-1 flex-col items-center overflow-x-clip px-4 py-10 sm:px-6 sm:py-12">
      <div className="relative z-10 w-full max-w-md">
        {/* Centered Header + Larger Spaced Subtitle */}
        <div className="text-center">
          <h1 className="font-display inline-flex items-center justify-center gap-2.5 text-[34px] font-extrabold leading-[1.08] tracking-tight text-slate-950 sm:text-[42px] dark:text-white">
            <Trophy className="h-8 w-8 text-[#6D28D9] sm:h-9 sm:w-9 dark:text-[#A855F7]" aria-hidden="true" />
            <span>
              Challenge <span className="text-[#6D28D9] dark:text-[#A855F7]">Mode</span>
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-md text-center text-[16.5px] font-medium leading-relaxed tracking-[0.045em] text-slate-600 sm:mt-6 sm:text-[18.5px] dark:text-zinc-300">
            Share any exam with friends and compete on a live leaderboard.
          </p>
        </div>

        {!isOnline && (
          <div
            role="status"
            className="mt-6 flex items-center gap-2.5 rounded-full border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200"
          >
            <WifiOff className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
            <span>Challenge mode needs an internet connection.</span>
          </div>
        )}

        {/* Full-Width Rounded Pill Cards / Buttons at Top */}
        <div className="mt-8 space-y-4">
          <button
            type="button"
            disabled={!isOnline}
            onClick={handleClickHost}
            className="flex min-h-[64px] w-full items-center justify-center rounded-full bg-[#6D28D9] px-6 text-[16px] font-bold tracking-wide text-white shadow-[0_12px_28px_-10px_rgba(109,40,217,0.62)] transition-all duration-150 hover:bg-[#5B21B6] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]"
          >
            <span className="inline-flex items-center gap-3.5">
              <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span aria-hidden="true" className="h-5 w-px bg-white/40" />
              <span className="whitespace-nowrap">Host a Challenge</span>
            </span>
          </button>

          <button
            type="button"
            disabled={!isOnline}
            onClick={handleClickJoin}
            className="flex min-h-[64px] w-full items-center justify-center rounded-full border-[1.5px] border-[#7C3AED] bg-white px-6 text-[16px] font-bold tracking-wide text-[#6D28D9] transition-all duration-150 hover:bg-[#F5F3FF] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#A855F7]/80 dark:bg-[#13131A] dark:text-[#C4B5FD] dark:hover:bg-[#7C3AED]/15"
          >
            <span className="inline-flex items-center gap-3.5">
              <Users className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span aria-hidden="true" className="h-5 w-px bg-[#7C3AED]/35 dark:bg-[#A855F7]/40" />
              <span className="whitespace-nowrap">Join a Challenge</span>
            </span>
          </button>
        </div>

        {/* Hosted challenges list (only shown when already signed in) */}
        {user && (
          <section className="mt-10 border-t border-slate-200 pt-6 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Challenges you hosted
              </h2>
              <div className="flex items-center gap-2">
                <span className="max-w-[130px] truncate rounded-full bg-[#F3EEFF] px-2.5 py-1 text-[11px] font-semibold text-[#5B21B6] dark:bg-[#7C3AED]/20 dark:text-[#D8B4FE]">
                  {user.displayName || 'Player'}
                </span>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  aria-label="Sign out"
                  className="inline-flex h-7 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </div>

            {listError && (
              <p className="mt-3 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
                {listError}
              </p>
            )}

            {loadingList ? (
              <div className="mt-3 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-500 dark:border-zinc-800 dark:bg-[#13131A] dark:text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin text-[#7C3AED]" />
                Loading your challenges...
              </div>
            ) : myChallenges.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-[#EDE9FE] bg-[#F8F6FF] p-5 text-center text-xs text-slate-500 dark:border-zinc-800 dark:bg-[#13131A] dark:text-zinc-400">
                No hosted challenges yet. Tap <strong className="text-[#6D28D9] dark:text-[#C4B5FD]">Host a Challenge</strong> above to start one.
              </div>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {myChallenges.map((room) => (
                  <li
                    key={room.challengeId}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-[#13131A]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-md border border-[#DDD6FE] bg-violet-50 px-1.5 py-0.5 font-mono font-bold tracking-wider text-[#7C3AED] dark:border-[#A855F7]/35 dark:bg-violet-950/50 dark:text-[#C4B5FD]">
                          {room.challengeId}
                        </span>
                        <span
                          className={
                            room.status === 'active'
                              ? 'font-semibold text-[#2563EB] dark:text-[#60A5FA]'
                              : 'font-medium text-slate-400 dark:text-zinc-500'
                          }
                        >
                          {room.status === 'active' ? 'Live' : 'Closed'}
                        </span>
                        <span className="text-slate-400 dark:text-zinc-600">·</span>
                        <span className="text-slate-500 tabular-nums dark:text-zinc-400">
                          {room.questionCount} Q · +{formatScore(room.positiveMarks)}
                        </span>
                        {typeof room.entryCount === 'number' && room.entryCount > 0 && (
                          <>
                            <span className="text-slate-400 dark:text-zinc-600">·</span>
                            <span className="text-slate-500 tabular-nums dark:text-zinc-400">
                              {room.entryCount} {room.entryCount === 1 ? 'player' : 'players'}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                        {room.title}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 tabular-nums dark:text-zinc-400">
                        <Clock className="h-3 w-3 shrink-0 text-[#6D28D9] dark:text-[#A855F7]" aria-hidden="true" />
                        <span>{formatTimeRemaining(room.expiresAtMs)} · auto-deletes after 24h</span>
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyShareLink(room.challengeId)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200 dark:hover:bg-zinc-900"
                      >
                        {copiedId === room.challengeId ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#7C3AED]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Link
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onJoinCode(room.challengeId)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#BFDBFE] bg-blue-50 px-3 text-xs font-semibold text-[#2563EB] hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-[#60A5FA]"
                      >
                        Open
                      </button>
                      {room.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => void handleCloseRoom(room.challengeId)}
                          className="inline-flex min-h-[34px] items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          Close
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Delete challenge ${room.title}`}
                        onClick={() => void handleDeleteRoom(room.challengeId)}
                        className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-full text-slate-400 hover:bg-blue-50 hover:text-[#2563EB] dark:text-zinc-500 dark:hover:bg-blue-950/40 dark:hover:text-[#60A5FA]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      {/* Login Popup Modal (only opened when signed-out user clicks Host a Challenge) */}
      {showLoginModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="challenge-login-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowLoginModal(false);
          }}
          className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div className="animate-panel-in w-full max-w-sm rounded-t-3xl border border-[#EDE9FE] bg-white p-6 text-center shadow-2xl sm:rounded-3xl dark:border-zinc-800 dark:bg-[#14141A]">
            <div className="flex justify-end">
              <button
                type="button"
                aria-label="Close sign in popup"
                onClick={() => setShowLoginModal(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-[#F5F3FF] hover:text-[#6D28D9] dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#F3EEFF] text-[#6D28D9] dark:bg-[#7C3AED]/25 dark:text-[#D8B4FE]">
              <Trophy className="h-7 w-7" aria-hidden="true" />
            </span>

            <h2
              id="challenge-login-title"
              className="mt-4 text-xl font-extrabold tracking-tight text-slate-900 dark:text-white"
            >
              Sign in to host
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              Sign in with Google to create a shareable challenge room and manage its live leaderboard.
            </p>

            {authError && (
              <p
                role="alert"
                className="mt-3 rounded-xl bg-blue-50 px-3 py-2 text-xs font-medium text-[#2563EB] dark:bg-blue-950/40 dark:text-[#60A5FA]"
              >
                {authError}
              </p>
            )}

            <button
              type="button"
              disabled={authLoading || !isOnline}
              onClick={() => void handleSignInFromPopup()}
              className="mt-5 inline-flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-full bg-[#6D28D9] px-5 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(109,40,217,0.6)] transition-colors hover:bg-[#5B21B6] disabled:opacity-50 dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]"
            >
              {authLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogIn className="h-4 w-4" aria-hidden="true" />
              )}
              Sign in with Google
            </button>
            <button
              type="button"
              onClick={() => setShowLoginModal(false)}
              className="mt-2.5 inline-flex min-h-[40px] w-full items-center justify-center rounded-full text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Host a Challenge Details Popup Modal */}
      {showHostModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="host-challenge-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowHostModal(false);
          }}
          className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div className="animate-panel-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#EDE9FE] bg-white p-6 shadow-2xl sm:rounded-3xl dark:border-zinc-800 dark:bg-[#14141A]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="host-challenge-title"
                  className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                >
                  Host a <span className="text-[#6D28D9] dark:text-[#A855F7]">Challenge</span>
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                  Link stays active for 24 hours, then deletes automatically.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close host popup"
                onClick={() => setShowHostModal(false)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-[#F5F3FF] hover:text-[#6D28D9] dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleHostSubmit(e)} className="mt-5 space-y-4">
              {/* Source Exam Selector */}
              <div>
                <label
                  htmlFor="host-source"
                  className="block text-xs font-semibold text-slate-600 dark:text-zinc-400"
                >
                  Question Set
                </label>
                <select
                  id="host-source"
                  value={selectedSourceId}
                  onChange={(e) => applySourceDefaults(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E6DFFF] bg-[#F7F5FF] px-3.5 text-sm font-medium text-slate-900 focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:focus:border-[#A855F7]"
                >
                  {exams.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.title} ({exam.questions.length} Q)
                    </option>
                  ))}
                  <option value={SAMPLE_OPTION_ID}>
                    Sample Set — CS Fundamentals ({samplePack.questions.length} Q)
                  </option>
                </select>
              </div>

              {/* Challenge Title */}
              <div>
                <label
                  htmlFor="host-title"
                  className="block text-xs font-semibold text-slate-600 dark:text-zinc-400"
                >
                  Challenge Title
                </label>
                <input
                  id="host-title"
                  type="text"
                  value={hostTitle}
                  onChange={(e) => {
                    setHostTitle(e.target.value);
                    if (hostFormError) setHostFormError(null);
                  }}
                  placeholder="e.g., Sunday CS Showdown"
                  className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E6DFFF] bg-[#F7F5FF] px-3.5 text-sm font-medium text-slate-900 placeholder-slate-400 focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:placeholder-zinc-500 dark:focus:border-[#A855F7]"
                />
              </div>

              {/* 3-Column Numeric Strip */}
              <div className="grid grid-cols-3 divide-x divide-[#EDE9FE] rounded-2xl border border-[#EDE9FE] bg-[#FAF8FF] p-3 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#0B0B0F]">
                <div className="pr-2.5">
                  <label
                    htmlFor="host-q-count"
                    className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400"
                  >
                    Questions
                  </label>
                  <input
                    id="host-q-count"
                    type="number"
                    min={1}
                    max={maxAvailableQuestions}
                    value={hostQuestionCount}
                    onChange={(e) => setHostQuestionCount(Number(e.target.value))}
                    className="mt-1 w-full bg-transparent text-base font-bold text-slate-900 tabular-nums focus:outline-none dark:text-white"
                  />
                </div>
                <div className="px-2.5">
                  <label
                    htmlFor="host-pos"
                    className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400"
                  >
                    Marks (+)
                  </label>
                  <input
                    id="host-pos"
                    type="number"
                    min={0.1}
                    step={0.5}
                    value={hostPositiveMarks}
                    onChange={(e) => setHostPositiveMarks(Number(e.target.value))}
                    className="mt-1 w-full bg-transparent text-base font-bold text-slate-900 tabular-nums focus:outline-none dark:text-white"
                  />
                </div>
                <div className="pl-2.5">
                  <label
                    htmlFor="host-neg"
                    className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400"
                  >
                    Negative (−)
                  </label>
                  <input
                    id="host-neg"
                    type="number"
                    min={0}
                    step={0.25}
                    value={hostNegativeMarks}
                    onChange={(e) => setHostNegativeMarks(Number(e.target.value))}
                    className="mt-1 w-full bg-transparent text-base font-bold text-slate-900 tabular-nums focus:outline-none dark:text-white"
                  />
                </div>
              </div>

              {/* Order toggles */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                    Questions Order
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {(['original', 'shuffled'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setHostQuestionOrder(mode)}
                        className={`min-h-[38px] rounded-full text-xs font-semibold capitalize transition-colors ${
                          hostQuestionOrder === mode
                            ? 'bg-[#6D28D9] text-white dark:bg-[#7C3AED]'
                            : 'border border-[#DDD6FE] bg-white text-slate-600 hover:bg-[#F5F3FF] dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-300'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                    Options Order
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {(['original', 'shuffled'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setHostOptionOrder(mode)}
                        className={`min-h-[38px] rounded-full text-xs font-semibold capitalize transition-colors ${
                          hostOptionOrder === mode
                            ? 'bg-[#6D28D9] text-white dark:bg-[#7C3AED]'
                            : 'border border-[#DDD6FE] bg-white text-slate-600 hover:bg-[#F5F3FF] dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-300'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Timer Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#EDE9FE] bg-[#FAF8FF] px-3.5 py-2.5 dark:border-zinc-800 dark:bg-[#0B0B0F]">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" aria-hidden="true" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                    Countdown timer
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  {hostTimerEnabled && (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        aria-label="Timer minutes"
                        min={1}
                        max={240}
                        value={hostTimerMinutes}
                        onChange={(e) => setHostTimerMinutes(Number(e.target.value))}
                        className="w-14 rounded-lg border border-[#DDD6FE] bg-white px-2 py-1 text-center text-xs font-bold text-slate-900 tabular-nums focus:border-[#6D28D9] focus:outline-none dark:border-zinc-700 dark:bg-[#14141A] dark:text-white"
                      />
                      <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                        min
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={hostTimerEnabled}
                    aria-label="Toggle countdown timer"
                    onClick={() => setHostTimerEnabled((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      hostTimerEnabled ? 'bg-[#6D28D9] dark:bg-[#7C3AED]' : 'bg-slate-300 dark:bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white transition-transform ${
                        hostTimerEnabled ? 'translate-x-5.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {hostFormError && (
                <p role="alert" className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                  {hostFormError}
                </p>
              )}

              <button
                type="submit"
                disabled={creatingChallenge || !isOnline}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#6D28D9] px-5 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(109,40,217,0.58)] transition-colors hover:bg-[#5B21B6] disabled:opacity-50 dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]"
              >
                {creatingChallenge ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                )}
                Create Challenge Link
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowHostModal(false);
                  onGoUpload();
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 py-1 text-xs font-semibold text-slate-500 transition-colors hover:text-[#6D28D9] dark:text-zinc-400 dark:hover:text-[#C4B5FD]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Or upload a new PDF first
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Join a Challenge Popup Modal */}
      {showJoinModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="join-challenge-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowJoinModal(false);
          }}
          className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div className="animate-panel-in w-full max-w-sm rounded-t-3xl border border-[#EDE9FE] bg-white p-6 shadow-2xl sm:rounded-3xl dark:border-zinc-800 dark:bg-[#14141A]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="join-challenge-title"
                  className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                >
                  Join a <span className="text-[#6D28D9] dark:text-[#A855F7]">Challenge</span>
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                  Enter the 6-character code or paste the invite link.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close join popup"
                onClick={() => setShowJoinModal(false)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-[#F5F3FF] hover:text-[#6D28D9] dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleJoinSubmit} className="mt-5 space-y-3.5">
              <div>
                <label
                  htmlFor="join-code-input"
                  className="block text-xs font-semibold text-slate-600 dark:text-zinc-400"
                >
                  Challenge Code or Invite URL
                </label>
                <input
                  id="join-code-input"
                  type="text"
                  autoFocus
                  value={joinInput}
                  onChange={(e) => {
                    setJoinInput(e.target.value);
                    if (joinError) setJoinError(null);
                  }}
                  placeholder="e.g. K7P2MX"
                  className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-[#E6DFFF] bg-[#F7F5FF] px-4 font-mono text-base font-bold uppercase tracking-widest text-slate-900 placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:placeholder-zinc-500 dark:focus:border-[#A855F7]"
                />
                {joinError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                    {joinError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={!isOnline}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#6D28D9] px-5 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(109,40,217,0.58)] transition-colors hover:bg-[#5B21B6] disabled:opacity-50 dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]"
              >
                Join Room
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
