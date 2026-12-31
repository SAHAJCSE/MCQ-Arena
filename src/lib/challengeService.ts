import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { AttemptResult, ChallengeEntry, ChallengeRoom, OrderMode, Question } from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  clampChallengeTitle,
  clampDisplayName,
  generateChallengeCode,
  MAX_CHALLENGE_QUESTIONS,
  sanitizeChallengeQuestions,
  sortLeaderboardEntries,
} from './challengeUtils';

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return Date.now();
}

function mapChallengeDoc(data: Record<string, unknown>): ChallengeRoom {
  return {
    challengeId: String(data.challengeId ?? ''),
    title: String(data.title ?? 'MCQ Challenge'),
    creatorUid: String(data.creatorUid ?? ''),
    creatorName: String(data.creatorName ?? 'Host'),
    questionCount: Number(data.questionCount ?? 0),
    positiveMarks: Number(data.positiveMarks ?? 1),
    negativeMarks: Number(data.negativeMarks ?? 0),
    durationSeconds: Number(data.durationSeconds ?? 0),
    questionOrder: data.questionOrder === 'shuffled' ? 'shuffled' : 'original',
    optionOrder: data.optionOrder === 'shuffled' ? 'shuffled' : 'original',
    status: data.status === 'closed' ? 'closed' : 'active',
    questions: Array.isArray(data.questions) ? (data.questions as Question[]) : [],
    createdAtMs: toMillis(data.createdAt),
    closedAtMs: data.closedAt ? toMillis(data.closedAt) : undefined,
  };
}

function mapEntryDoc(data: Record<string, unknown>): ChallengeEntry {
  return {
    uid: String(data.uid ?? ''),
    challengeId: String(data.challengeId ?? ''),
    displayName: String(data.displayName ?? 'Player'),
    obtainedMarks: Number(data.obtainedMarks ?? 0),
    totalMarks: Number(data.totalMarks ?? 0),
    percentage: Number(data.percentage ?? 0),
    accuracy: Number(data.accuracy ?? 0),
    correctCount: Number(data.correctCount ?? 0),
    incorrectCount: Number(data.incorrectCount ?? 0),
    unattemptedCount: Number(data.unattemptedCount ?? 0),
    timeTakenSeconds: Number(data.timeTakenSeconds ?? 0),
    submittedAtMs: toMillis(data.submittedAt),
  };
}

export interface CreateChallengeInput {
  title: string;
  creatorName: string;
  questions: Question[];
  questionCount: number;
  positiveMarks: number;
  negativeMarks: number;
  durationSeconds?: number;
  questionOrder: OrderMode;
  optionOrder: OrderMode;
}

export async function createChallengeRoom(input: CreateChallengeInput): Promise<ChallengeRoom> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with Google to create a shareable challenge.');
  }

  const eligible = input.questions.filter(
    (q) => q.options.length >= 2 && q.correctOptionIds.length > 0
  );
  if (eligible.length === 0) {
    throw new Error('Add at least one question with a marked correct answer.');
  }

  const cappedCount = Math.max(
    1,
    Math.min(MAX_CHALLENGE_QUESTIONS, Math.floor(input.questionCount), eligible.length)
  );
  const sanitizedQuestions = sanitizeChallengeQuestions(eligible, cappedCount);
  const safePositive = Math.min(100, Math.max(0.1, Number(input.positiveMarks) || 1));
  const safeNegative = Math.min(100, Math.max(0, Number(input.negativeMarks) || 0));
  const safeDuration = Math.min(
    14400,
    Math.max(0, Math.round(Number(input.durationSeconds ?? 0) || 0))
  );

  // Pick a fresh 6-character code (retry once on unlikely collision)
  let challengeId = generateChallengeCode(6);
  const firstSnap = await getDoc(doc(db, 'challenges', challengeId)).catch(() => null);
  if (firstSnap?.exists()) {
    challengeId = generateChallengeCode(6);
  }

  const path = `challenges/${challengeId}`;
  const payload = {
    challengeId,
    title: clampChallengeTitle(input.title),
    creatorUid: user.uid,
    creatorName: clampDisplayName(input.creatorName || user.displayName || 'Host', 'Host'),
    questionCount: sanitizedQuestions.length,
    positiveMarks: safePositive,
    negativeMarks: safeNegative,
    durationSeconds: safeDuration,
    questionOrder: input.questionOrder,
    optionOrder: input.optionOrder,
    status: 'active' as const,
    questions: sanitizedQuestions,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'challenges', challengeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    ...payload,
    createdAtMs: Date.now(),
  };
}

export async function fetchChallengeByCode(code: string): Promise<ChallengeRoom | null> {
  const path = `challenges/${code}`;
  try {
    const snap = await getDoc(doc(db, 'challenges', code));
    if (!snap.exists()) return null;
    return mapChallengeDoc(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchMyChallenges(): Promise<ChallengeRoom[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const path = 'challenges';
  try {
    const q = query(
      collection(db, path),
      where('creatorUid', '==', user.uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapChallengeDoc(d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function closeChallengeRoom(challengeId: string): Promise<void> {
  const path = `challenges/${challengeId}`;
  try {
    await updateDoc(doc(db, 'challenges', challengeId), {
      status: 'closed',
      closedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChallengeRoom(challengeId: string): Promise<void> {
  const path = `challenges/${challengeId}`;
  try {
    await deleteDoc(doc(db, 'challenges', challengeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitChallengeEntry(
  challenge: ChallengeRoom,
  displayName: string,
  result: AttemptResult,
  timeTakenSeconds: number
): Promise<ChallengeEntry> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with Google to submit your score.');
  }

  const path = `challenges/${challenge.challengeId}/entries/${user.uid}`;
  const safeTime = Math.max(0, Math.min(86400, Math.round(timeTakenSeconds)));
  const entryPayload = {
    uid: user.uid,
    challengeId: challenge.challengeId,
    displayName: clampDisplayName(displayName || user.displayName || 'Player'),
    obtainedMarks: Number(result.obtainedMarks.toFixed(2)),
    totalMarks: Number(result.totalMarks.toFixed(2)),
    percentage: Math.max(0, Math.min(100, Number(result.percentage.toFixed(2)))),
    accuracy: Math.max(0, Math.min(100, Number(result.accuracy.toFixed(2)))),
    correctCount: result.correctCount,
    incorrectCount: result.incorrectCount,
    unattemptedCount: result.unattemptedCount,
    timeTakenSeconds: safeTime,
    submittedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'challenges', challenge.challengeId, 'entries', user.uid), entryPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    ...entryPayload,
    submittedAtMs: Date.now(),
  };
}

export function subscribeToChallenge(
  challengeId: string,
  onChange: (room: ChallengeRoom | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `challenges/${challengeId}`;
  return onSnapshot(
    doc(db, 'challenges', challengeId),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      onChange(mapChallengeDoc(snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToChallengeEntries(
  challengeId: string,
  onChange: (entries: ChallengeEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `challenges/${challengeId}/entries`;
  const liveQuery = query(collection(db, path), limit(50));
  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const mapped = snapshot.docs.map((d) => mapEntryDoc(d.data() as Record<string, unknown>));
      onChange(sortLeaderboardEntries(mapped));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}
