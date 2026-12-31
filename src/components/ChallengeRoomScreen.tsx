import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Eye,
  Lock,
  Loader2,
  LogIn,
  Play,
  RotateCcw,
  Share2,
  Trophy,
  Users,
} from 'lucide-react';
import type { ChallengeEntry, ChallengeRoom, Question } from '../types';
import {
  buildChallengeShareMessage,
  buildChallengeShareUrl,
  clampDisplayName,
  formatDuration,
  formatTimeRemaining,
  isChallengeExpired,
} from '../lib/challengeUtils';
import {
  closeChallengeRoom,
  fetchChallengeQuestions,
  fetchMoreChallengeEntries,
  purgeExpiredChallenge,
  subscribeToChallenge,
  subscribeToChallengeEntries,
} from '../lib/challengeService';
import type { DocumentSnapshot } from 'firebase/firestore';
import { formatAuthError, signInWithGoogle } from '../lib/firebase';
import { formatScore } from '../lib/examEngine';

interface ChallengeRoomScreenProps {
  challengeCode: string;
  user: User | null;
  authReady: boolean;
  isOnline: boolean;
  hasLocalReviewForCode: boolean;
  onStartChallenge: (room: ChallengeRoom, displayName: string, questions: Question[]) => void;
  onReviewMyAttempt: (challengeCode: string) => void;
  onPracticeLocally: (room: ChallengeRoom, questions: Question[]) => void;
  onBack: () => void;
}

export function ChallengeRoomScreen({
  challengeCode,
  user,
  authReady,
  isOnline,
  hasLocalReviewForCode,
  onStartChallenge,
  onReviewMyAttempt,
  onPracticeLocally,
  onBack,
}: ChallengeRoomScreenProps) {
  const [room, setRoom] = useState<ChallengeRoom | null>(null);
  const [entries, setEntries] = useState<ChallengeEntry[]>([]);
  const [extraEntries, setExtraEntries] = useState<ChallengeEntry[]>([]);
  const [lastEntryDoc, setLastEntryDoc] = useState<DocumentSnapshot | null>(null);
  const [hasMoreEntries, setHasMoreEntries] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [startingExam, setStartingExam] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (user?.displayName && !displayName) {
      setDisplayName(clampDisplayName(user.displayName.split(' ')[0] || user.displayName));
    }
  }, [user?.displayName, displayName]);

  useEffect(() => {
    if (!authReady || !user || !challengeCode || !isOnline) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setExtraEntries([]);
    setLastEntryDoc(null);
    setHasMoreEntries(false);

    const unsubRoom = subscribeToChallenge(
      challengeCode,
      (nextRoom) => {
        setRoom(nextRoom);
        setLoading(false);
        if (!nextRoom) {
          setEntries([]);
          setExtraEntries([]);
          setHasMoreEntries(false);
          return;
        }
        if (isChallengeExpired(nextRoom.expiresAtMs)) {
          void purgeExpiredChallenge(nextRoom);
        }
      },
      () => {
        setError('Could not load this challenge room. Check the code and your connection.');
        setLoading(false);
      }
    );

    const unsubEntries = subscribeToChallengeEntries(
      challengeCode,
      (page) => {
        setEntries(page.entries);
        setLastEntryDoc(page.lastDoc);
        setHasMoreEntries(page.hasMore);
      },
      () => {
        // Ignore transient entries error if parent doc doesn't exist
      }
    );

    return () => {
      unsubRoom();
      unsubEntries();
    };
  }, [authReady, user, challengeCode, isOnline]);

  const handleLoadMoreEntries = async () => {
    if (!lastEntryDoc || loadingMore) return;
    setLoadingMore(true);
    try {
      const nextPage = await fetchMoreChallengeEntries(challengeCode, lastEntryDoc);
      setExtraEntries((prev) => {
        const seen = new Set([...entries, ...prev].map((e) => e.uid));
        return [...prev, ...nextPage.entries.filter((e) => !seen.has(e.uid))];
      });
      setLastEntryDoc(nextPage.lastDoc);
      setHasMoreEntries(nextPage.hasMore);
    } catch {
      // Ignore pagination failure softly
    } finally {
      setLoadingMore(false);
    }
  };

  const handleStartWithLazyQuestions = async () => {
    if (!room || startingExam) return;
    setStartingExam(true);
    setError(null);
    try {
      const resolvedQuestions = await fetchChallengeQuestions(room);
      onStartChallenge(
        { ...room, questions: resolvedQuestions },
        clampDisplayName(displayName || user?.displayName || 'Player'),
        resolvedQuestions
      );
    } catch {
      setError('Could not load challenge questions. This link may have expired.');
    } finally {
      setStartingExam(false);
    }
  };

  const handlePracticeWithLazyQuestions = async () => {
    if (!room || startingExam) return;
    setStartingExam(true);
    setError(null);
    try {
      const resolvedQuestions = await fetchChallengeQuestions(room);
      onPracticeLocally({ ...room, questions: resolvedQuestions }, resolvedQuestions);
    } catch {
      setError('Could not load challenge questions right now.');
    } finally {
      setStartingExam(false);
    }
  };

  const handleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const shareUrl = buildChallengeShareUrl(challengeCode);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(challengeCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyOrShareLink = async () => {
    const text = room
      ? buildChallengeShareMessage(room.title, room.challengeId, shareUrl)
      : `Join my MCQ Arena challenge: ${challengeCode}\n${shareUrl}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: room ? `MCQ Arena · ${room.title}` : 'MCQ Arena Challenge',
          text,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall back to copying link
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCloseChallenge = async () => {
    if (!room) return;
    setClosing(true);
    try {
      await closeChallengeRoom(room.challengeId);
    } catch {
      setError('Could not close this challenge right now.');
    } finally {
      setClosing(false);
    }
  };

  const allEntries =
    extraEntries.length > 0
      ? [
          ...entries,
          ...extraEntries.filter((ex) => !entries.some((e) => e.uid === ex.uid)),
        ]
      : entries;
  const myUid = user?.uid;
  const myIndex = myUid ? allEntries.findIndex((e) => e.uid === myUid) : -1;
  const myEntry = myIndex >= 0 ? allEntries[myIndex] : null;
  const leader = allEntries[0] ?? null;
  const isCreator = Boolean(room && myUid && room.creatorUid === myUid);
  const isExpired = Boolean(room && isChallengeExpired(room.expiresAtMs));
  const totalPlayersDisplay = Math.max(room?.entryCount ?? 0, allEntries.length);

  if (!authReady || (user && loading)) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm font-medium text-slate-600 shadow-xs dark:border-zinc-800 dark:bg-[#13131A] dark:text-zinc-300">
          <Loader2 className="h-4 w-4 animate-spin text-[#7C3AED]" />
          Loading challenge {challengeCode}...
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-[#13131A]">
          <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#DDD6FE] bg-violet-50 text-[#7C3AED] dark:border-[#A855F7]/35 dark:bg-violet-950/50 dark:text-[#C4B5FD]">
            <Trophy className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-4 font-mono text-xs font-bold tracking-[0.2em] text-[#2563EB] dark:text-[#60A5FA]">
            CODE: {challengeCode}
          </p>
          <h1 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
            You&apos;re invited to compete
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
            Sign in with Google to load the exam questions and post your score to the live leaderboard.
          </p>
          <button
            type="button"
            disabled={authLoading || !isOnline}
            onClick={() => void handleSignIn()}
            className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-50 dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
          >
            {authLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogIn className="h-4 w-4" aria-hidden="true" />
            )}
            Sign in &amp; join challenge
          </button>
          {authError && (
            <p role="alert" className="mt-3 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
              {authError}
            </p>
          )}
          <button
            type="button"
            onClick={onBack}
            className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back
          </button>
        </div>
      </main>
    );
  }

  if (error || !room) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-[#13131A]">
          <AlertCircle className="mx-auto h-6 w-6 text-[#2563EB] dark:text-[#60A5FA]" />
          <h1 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
            Challenge not found
          </h1>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
            {error || `No challenge exists with code "${challengeCode}". Double-check the link with your friend.`}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-5 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] px-5 text-sm font-semibold text-white hover:bg-[#6D28D9] dark:bg-[#9333EA]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Challenges
          </button>
        </div>
      </main>
    );
  }

  if (isExpired) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-[#13131A]">
          <Clock className="mx-auto h-6 w-6 text-[#F43F5E]" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
            Challenge link expired
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
            Challenge links stay active for 24 hours and are deleted automatically after expiry. Ask the host for a fresh challenge link.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-5 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] px-5 text-sm font-semibold text-white hover:bg-[#6D28D9] dark:bg-[#9333EA]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Challenges
          </button>
        </div>
      </main>
    );
  }

  const gapToLeader =
    myEntry && leader && myIndex > 0
      ? Number((leader.obtainedMarks - myEntry.obtainedMarks).toFixed(2))
      : 0;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 pb-16 sm:px-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#7C3AED] dark:text-zinc-400 dark:hover:text-[#C4B5FD]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All challenges
      </button>

      {/* Challenge Overview Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-[#13131A]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                title="Copy challenge code"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#DDD6FE] bg-violet-50 px-2 py-0.5 font-mono font-bold tracking-widest text-[#7C3AED] transition-colors hover:bg-violet-100 dark:border-[#A855F7]/35 dark:bg-violet-950/50 dark:text-[#C4B5FD]"
              >
                {room.challengeId}
                {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              </button>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  room.status === 'active'
                    ? 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-[#60A5FA]'
                    : 'bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                {room.status === 'closed' && <Lock className="h-3 w-3" aria-hidden="true" />}
                {room.status === 'active' ? 'Live' : 'Closed'}
              </span>
              <span className="text-slate-400 dark:text-zinc-600">·</span>
              <span className="text-slate-500 dark:text-zinc-400">
                Hosted by <strong className="font-semibold text-slate-700 dark:text-zinc-200">{room.creatorName}</strong>
              </span>
            </div>

            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {room.title}
            </h1>
            <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-zinc-400">
              {room.questionCount} questions · +{formatScore(room.positiveMarks)} / -
              {formatScore(room.negativeMarks)} marks
              {room.durationSeconds > 0
                ? ` · ${Math.round(room.durationSeconds / 60)} min timer`
                : ' · Untimed'}
              {' · '}
              <span className="font-medium text-slate-600 dark:text-zinc-300">
                {formatTimeRemaining(room.expiresAtMs)}
              </span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyOrShareLink()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-blue-50 px-3.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-[#60A5FA]"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
              {copiedLink ? 'Link copied' : 'Invite friends'}
            </button>
            {isCreator && room.status === 'active' && (
              <button
                type="button"
                disabled={closing}
                onClick={() => void handleCloseChallenge()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                {closing ? 'Closing...' : 'Close'}
              </button>
            )}
          </div>
        </div>

        {/* Action area: start vs already submitted */}
        <div className="mt-5 border-t border-slate-200 pt-5 dark:border-zinc-800">
          {myEntry ? (
            <div className="space-y-3">
              <div className="flex flex-col gap-3 rounded-lg border border-[#DDD6FE] bg-violet-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#A855F7]/35 dark:bg-violet-950/35">
                <div>
                  <p className="text-xs font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                    {myIndex === 0
                      ? 'You are in 1st place!'
                      : `You are #${myIndex + 1} of ${totalPlayersDisplay}${
                          gapToLeader > 0
                            ? ` · ${formatScore(gapToLeader)} marks behind ${leader?.displayName}`
                            : ' · Tied score (faster time wins)'
                        }`}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 tabular-nums dark:text-zinc-300">
                    Official score:{' '}
                    <strong className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatScore(myEntry.obtainedMarks)} / {formatScore(myEntry.totalMarks)}
                    </strong>{' '}
                    · {formatScore(myEntry.accuracy)}% accuracy · {formatDuration(myEntry.timeTakenSeconds)}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                  Locked in
                </span>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {hasLocalReviewForCode && (
                  <button
                    type="button"
                    onClick={() => onReviewMyAttempt(room.challengeId)}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 text-xs font-semibold text-white hover:bg-[#6D28D9] dark:bg-[#9333EA]"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    Review my answers
                  </button>
                )}
                <button
                  type="button"
                  disabled={startingExam}
                  onClick={() => void handlePracticeWithLazyQuestions()}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  {startingExam ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  )}
                  Practice again locally
                </button>
              </div>
            </div>
          ) : room.status === 'active' ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label
                  htmlFor="challenge-nickname"
                  className="block text-xs font-medium text-slate-600 dark:text-zinc-400"
                >
                  Your leaderboard name
                </label>
                <input
                  id="challenge-nickname"
                  type="text"
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Enter your nickname"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder-slate-400 focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-white dark:placeholder-zinc-500"
                />
              </div>
              <button
                type="button"
                disabled={startingExam}
                onClick={() => void handleStartWithLazyQuestions()}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] active:scale-[0.985] disabled:opacity-60 dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
              >
                {startingExam ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )}
                {startingExam ? 'Loading...' : 'Start challenge'}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                This challenge is closed for new official scores.
              </p>
              <button
                type="button"
                disabled={startingExam}
                onClick={() => void handlePracticeWithLazyQuestions()}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200"
              >
                {startingExam ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Practice locally
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Live Leaderboard */}
      <section
        aria-label="Live leaderboard"
        className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-[#13131A]"
      >
        <div className="flex items-center justify-between gap-2 pb-4">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#7C3AED] dark:text-[#C4B5FD]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Live leaderboard
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 tabular-nums dark:text-zinc-400">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {totalPlayersDisplay} {totalPlayersDisplay === 1 ? 'player' : 'players'}
          </span>
        </div>

        {allEntries.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 text-center dark:border-zinc-800 dark:bg-[#0B0B0F]">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No scores yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Finish the challenge first to claim the #1 spot on the board.
            </p>
          </div>
        ) : (
          <>
          <ol className="space-y-2">
            {allEntries.map((entry, idx) => {
              const rank = idx + 1;
              const isMe = Boolean(myUid && entry.uid === myUid);
              const rankStyle =
                rank === 1
                  ? 'border-[#C4B5FD] bg-violet-50 text-[#6D28D9] dark:border-[#A855F7]/50 dark:bg-violet-950/60 dark:text-[#DDD6FE]'
                  : rank === 2
                    ? 'border-[#BFDBFE] bg-blue-50 text-[#1D4ED8] dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-[#93C5FD]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-300';
              return (
                <li
                  key={entry.uid}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-3 ${
                    isMe
                      ? 'border-[#7C3AED] bg-violet-50/40 dark:border-[#A855F7]/60 dark:bg-violet-950/25'
                      : 'border-slate-200 bg-white dark:border-zinc-800 dark:bg-[#14141A]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold tabular-nums ${rankStyle}`}
                    >
                      {rank}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {entry.displayName}
                        {isMe && (
                          <span className="ml-1.5 text-[11px] font-semibold text-[#7C3AED] dark:text-[#C4B5FD]">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="flex items-center gap-2 text-[11px] text-slate-500 tabular-nums dark:text-zinc-400">
                        <span>{formatScore(entry.accuracy)}% acc</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {formatDuration(entry.timeTakenSeconds)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-sm font-bold text-[#7C3AED] dark:text-[#C4B5FD]">
                      {formatScore(entry.obtainedMarks)}
                      <span className="text-xs font-normal text-slate-400 dark:text-zinc-500">
                        /{formatScore(entry.totalMarks)}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {formatScore(entry.percentage)}%
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
          {hasMoreEntries && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMoreEntries()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                {loadingMore ? 'Loading...' : 'Load more players'}
              </button>
            </div>
          )}
          </>
        )}
      </section>
    </main>
  );
}
