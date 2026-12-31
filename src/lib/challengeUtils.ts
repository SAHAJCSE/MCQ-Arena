import type { ChallengeEntry, Question } from '../types';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CHALLENGE_CODE_RE = /^[A-Z0-9]{6}$/;
export const MAX_CHALLENGE_TITLE_LENGTH = 120;
export const MAX_DISPLAY_NAME_LENGTH = 40;
export const MAX_CHALLENGE_QUESTIONS = 50;
export const CHALLENGE_TTL_HOURS = 24;
export const CHALLENGE_TTL_MS = CHALLENGE_TTL_HOURS * 60 * 60 * 1000;

export function getChallengeExpiresAtMs(createdAtMs: number, explicitExpiresAtMs?: number): number {
  if (typeof explicitExpiresAtMs === 'number' && Number.isFinite(explicitExpiresAtMs)) {
    // Never treat a link as living longer than 24h after creation
    return Math.min(explicitExpiresAtMs, createdAtMs + CHALLENGE_TTL_MS);
  }
  return createdAtMs + CHALLENGE_TTL_MS;
}

export function isChallengeExpired(expiresAtMs: number, nowMs = Date.now()): boolean {
  return nowMs >= expiresAtMs;
}

export function formatTimeRemaining(expiresAtMs: number, nowMs = Date.now()): string {
  const remainingMs = expiresAtMs - nowMs;
  if (remainingMs <= 0) return 'Expired';
  const totalMinutes = Math.ceil(remainingMs / 60_000);
  if (totalMinutes < 1) return '<1m left';
  if (totalMinutes < 60) return `${totalMinutes}m left`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (mins === 0) return `${hours}h left`;
  return `${hours}h ${mins}m left`;
}

export function generateChallengeCode(length = 6): string {
  const chars: string[] = [];
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(length);
    crypto.getRandomValues(buf);
    for (let i = 0; i < length; i += 1) {
      chars.push(CODE_ALPHABET[buf[i] % CODE_ALPHABET.length]);
    }
  } else {
    for (let i = 0; i < length; i += 1) {
      chars.push(CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]);
    }
  }
  return chars.join('');
}

export function normalizeChallengeCode(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Support pasting a full share link like https://example.com/?challenge=K7P2MX
  const queryMatch = trimmed.match(/[?&]challenge=([a-zA-Z0-9]{6})(?:&|#|$)/i);
  if (queryMatch) {
    const code = queryMatch[1].toUpperCase();
    return CHALLENGE_CODE_RE.test(code) ? code : null;
  }

  const cleaned = trimmed.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (CHALLENGE_CODE_RE.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function buildChallengeShareUrl(code: string, origin?: string): string {
  const base =
    origin ??
    (typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://mcq-arena.app');
  const url = new URL(base);
  url.searchParams.set('challenge', code.toUpperCase());
  return url.toString();
}

export function clampDisplayName(raw: string, fallback = 'Player'): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return fallback;
  return trimmed.slice(0, MAX_DISPLAY_NAME_LENGTH);
}

export function clampChallengeTitle(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'MCQ Arena Challenge';
  return trimmed.slice(0, MAX_CHALLENGE_TITLE_LENGTH);
}

export function sanitizeChallengeQuestions(questions: Question[], count: number): Question[] {
  const safeCount = Math.max(1, Math.min(MAX_CHALLENGE_QUESTIONS, Math.floor(count), questions.length));
  return questions.slice(0, safeCount).map((q, index) => {
    const options = q.options.slice(0, 8).map((opt, optIdx) => ({
      id: (opt.id || `opt_${index}_${optIdx}`).slice(0, 64),
      text: opt.text.trim().slice(0, 300),
    }));
    const validOptionIds = new Set(options.map((o) => o.id));
    const correctOptionIds = q.correctOptionIds
      .filter((id) => validOptionIds.has(id))
      .slice(0, 8);

    const sanitized: Question = {
      id: (q.id || `q_${index + 1}`).slice(0, 64),
      questionNumber: index + 1,
      questionText: q.questionText.trim().slice(0, 1200),
      options,
      correctOptionIds,
      questionType: q.questionType,
      confidence: 1,
      verificationStatus: 'verified',
    };
    if (q.explanation && q.explanation.trim()) {
      sanitized.explanation = q.explanation.trim().slice(0, 1000);
    }
    return sanitized;
  });
}

export function sortLeaderboardEntries(entries: ChallengeEntry[]): ChallengeEntry[] {
  return [...entries].sort((a, b) => {
    if (b.obtainedMarks !== a.obtainedMarks) {
      return b.obtainedMarks - a.obtainedMarks;
    }
    if (a.timeTakenSeconds !== b.timeTakenSeconds) {
      return a.timeTakenSeconds - b.timeTakenSeconds;
    }
    return a.submittedAtMs - b.submittedAtMs;
  });
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function buildChallengeShareMessage(title: string, code: string, url: string): string {
  return `Join my MCQ Arena challenge: "${title}"\nCode: ${code}\n${url}`;
}
