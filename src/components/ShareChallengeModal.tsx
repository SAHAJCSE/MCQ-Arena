import { useState } from 'react';
import { ArrowRight, Check, Clock, Copy, Link2, Share2, Trophy, X } from 'lucide-react';
import type { ChallengeRoom } from '../types';
import {
  buildChallengeShareMessage,
  buildChallengeShareUrl,
  formatTimeRemaining,
} from '../lib/challengeUtils';
import { formatScore } from '../lib/examEngine';

interface ShareChallengeModalProps {
  room: ChallengeRoom;
  onOpenRoom: (code: string) => void;
  onClose: () => void;
}

export function ShareChallengeModal({
  room,
  onOpenRoom,
  onClose,
}: ShareChallengeModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sharedOk, setSharedOk] = useState(false);

  const shareUrl = buildChallengeShareUrl(room.challengeId);
  const shareText = buildChallengeShareMessage(room.title, room.challengeId, shareUrl);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.challengeId);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `MCQ Arena · ${room.title}`,
          text: shareText,
          url: shareUrl,
        });
        setSharedOk(true);
        window.setTimeout(() => setSharedOk(false), 1800);
        return;
      } catch {
        // Fall through to copying the full invite link
      }
    }
    await handleCopyLink();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-challenge-title"
      className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="animate-panel-in w-full max-w-md rounded-t-xl border border-slate-200 bg-white p-6 shadow-xl sm:rounded-xl dark:border-zinc-800 dark:bg-[#14141A]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-[#7C3AED] dark:border-violet-900/60 dark:bg-violet-950/50 dark:text-[#C4B5FD]">
              <Trophy className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="share-challenge-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                Challenge ready
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Send this code or link to friends to compete.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close share dialog"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-zinc-800 dark:bg-[#0B0B0F]">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
            {room.title}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-zinc-400">
            {room.questionCount} questions · +{formatScore(room.positiveMarks)} / -
            {formatScore(room.negativeMarks)}
            {room.durationSeconds > 0
              ? ` · ${Math.round(room.durationSeconds / 60)} min timer`
              : ' · Untimed'}
          </p>

          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#DDD6FE] bg-white px-4 py-3 dark:border-[#A855F7]/35 dark:bg-[#14141A]">
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Challenge code
              </p>
              <p className="font-mono text-2xl font-bold tracking-[0.2em] text-[#7C3AED] dark:text-[#C4B5FD]">
                {room.challengeId}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-violet-50 hover:text-[#7C3AED] dark:border-zinc-700 dark:bg-[#0B0B0F] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#7C3AED] dark:text-[#C4B5FD]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 dark:border-zinc-700 dark:bg-[#14141A] dark:text-zinc-300">
              <Link2 className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
              <span className="truncate font-mono">{shareUrl}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-blue-50 px-3 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-[#60A5FA]"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedLink ? 'Copied' : 'Link'}
            </button>
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#6D28D9] dark:text-[#A855F7]" aria-hidden="true" />
            <span>
              Valid for 24 hours ({formatTimeRemaining(room.expiresAtMs)}) — deleted automatically after expiry.
            </span>
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-[#BFDBFE] bg-blue-50 px-4 text-sm font-semibold text-[#2563EB] transition-colors hover:bg-blue-100 active:scale-[0.985] dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-[#60A5FA]"
          >
            {sharedOk ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            {sharedOk ? 'Shared' : 'Share invite'}
          </button>
          <button
            type="button"
            onClick={() => onOpenRoom(room.challengeId)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] active:scale-[0.985] dark:bg-[#9333EA] dark:hover:bg-[#7E22CE]"
          >
            Open leaderboard
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
