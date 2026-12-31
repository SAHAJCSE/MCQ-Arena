import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import type { AttemptResult, ChallengeEntry, ChallengeRoom, OrderMode, Question } from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  CHALLENGE_TTL_MS,
  clampChallengeTitle,
  clampDisplayName,
  generateChallengeCode,
  getChallengeExpiresAtMs,
  isChallengeExpired,
  MAX_CHALLENGE_QUESTIONS,
  sanitizeChallengeQuestions,
  sortLeaderboardEntries,
} from './challengeUtils';
import {
  chunkArray,
  compactQuestionsForStorage,
  hydrateQuestionsFromStorage,
  Singleflight,
  TtlCache,
} from './dbOptimizer';

const SCHEMA_VERSION = 2;
const LEADERBOARD_PAGE_SIZE = 25;
const CHALLENGE_LIST_LIMIT = 25;

// In-memory LRU TTL caches + singleflight request coalescing
const roomMetaCache = new TtlCache<ChallengeRoom | null>(64, 30_000);
const questionsCache = new TtlCache<Question[]>(32, 5 * 60_000);
const myChallengesCache = new TtlCache<ChallengeRoom[]>(8, 60_000);
const singleflight = new Singleflight();

function toMillis(value: unknown, fallback?: number): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return fallback ?? Date.now();
}

function toOptionalMillis(value: unknown): number | undefined {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return undefined;
}

function mapChallengeDoc(data: Record<string, unknown>): ChallengeRoom {
  const createdAtMs = toMillis(data.createdAt);
  const explicitExpiresAtMs = toOptionalMillis(data.expiresAt);
  const hasSeparatePayload = data.hasSeparatePayload === true;
  const inlineQuestions = Array.isArray(data.questions)
    ? hydrateQuestionsFromStorage(data.questions)
    : [];

  return {
    challengeId: String(data.challengeId ?? ''),
    title: String(data.title ?? 'MCQ Challenge'),
    creatorUid: String(data.creatorUid ?? ''),
    creatorName: String(data.creatorName ?? 'Host'),
    questionCount: Number(data.questionCount ?? inlineQuestions.length ?? 0),
    positiveMarks: Number(data.positiveMarks ?? 1),
    negativeMarks: Number(data.negativeMarks ?? 0),
    durationSeconds: Number(data.durationSeconds ?? 0),
    questionOrder: data.questionOrder === 'shuffled' ? 'shuffled' : 'original',
    optionOrder: data.optionOrder === 'shuffled' ? 'shuffled' : 'original',
    status: data.status === 'closed' ? 'closed' : 'active',
    questions: inlineQuestions,
    entryCount: typeof data.entryCount === 'number' ? data.entryCount : undefined,
    hasSeparatePayload: hasSeparatePayload || inlineQuestions.length === 0,
    createdAtMs,
    expiresAtMs: getChallengeExpiresAtMs(createdAtMs, explicitExpiresAtMs),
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

export function invalidateChallengeCaches(challengeId?: string): void {
  if (challengeId) {
    roomMetaCache.delete(challengeId);
    questionsCache.delete(challengeId);
  }
  myChallengesCache.clear();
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

/**
 * Creates a v2 split-document challenge room atomically in a single writeBatch:
 * - /challenges/{id} holds compact metadata (<1 KB) for ultra-cheap listing & live listeners
 * - /challenges/{id}/payload/questions holds compacted question items (loaded lazily)
 * Both docs carry a native expiresAt Timestamp set 24 hours ahead for TTL cleanup.
 * Eliminates the extra collision pre-check read by retrying once only on conflict.
 */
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
  const compactedQuestions = compactQuestionsForStorage(sanitizedQuestions);
  const safePositive = Math.min(100, Math.max(0.1, Number(input.positiveMarks) || 1));
  const safeNegative = Math.min(100, Math.max(0, Number(input.negativeMarks) || 0));
  const safeDuration = Math.min(
    14400,
    Math.max(0, Math.round(Number(input.durationSeconds ?? 0) || 0))
  );
  const nowMs = Date.now();
  const expiresAtMs = nowMs + CHALLENGE_TTL_MS;
  const expiresAtTs = Timestamp.fromMillis(expiresAtMs);
  const safeTitle = clampChallengeTitle(input.title);
  const safeCreatorName = clampDisplayName(input.creatorName || user.displayName || 'Host', 'Host');

  const attemptWrite = async (challengeId: string) => {
    const metaRef = doc(db, 'challenges', challengeId);
    const payloadRef = doc(db, 'challenges', challengeId, 'payload', 'questions');
    const batch = writeBatch(db);

    batch.set(metaRef, {
      challengeId,
      title: safeTitle,
      creatorUid: user.uid,
      creatorName: safeCreatorName,
      questionCount: compactedQuestions.length,
      positiveMarks: safePositive,
      negativeMarks: safeNegative,
      durationSeconds: safeDuration,
      questionOrder: input.questionOrder,
      optionOrder: input.optionOrder,
      status: 'active' as const,
      entryCount: 0,
      hasSeparatePayload: true,
      schemaVersion: SCHEMA_VERSION,
      createdAt: serverTimestamp(),
      expiresAt: expiresAtTs,
    });

    batch.set(payloadRef, {
      challengeId,
      creatorUid: user.uid,
      questionCount: compactedQuestions.length,
      questions: compactedQuestions,
      createdAt: serverTimestamp(),
      expiresAt: expiresAtTs,
    });

    await batch.commit();
  };

  let challengeId = generateChallengeCode(6);
  try {
    await attemptWrite(challengeId);
  } catch (firstError) {
    // Retry once with a fresh code in case of a 1-in-1B collision (saves 1 read on normal path)
    const isPermissionError =
      firstError instanceof Error &&
      firstError.message.toLowerCase().includes('permission');
    if (isPermissionError) {
      challengeId = generateChallengeCode(6);
      try {
        await attemptWrite(challengeId);
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.CREATE, `challenges/${challengeId}`);
      }
    } else {
      handleFirestoreError(firstError, OperationType.CREATE, `challenges/${challengeId}`);
    }
  }

  const createdRoom: ChallengeRoom = {
    challengeId,
    title: safeTitle,
    creatorUid: user.uid,
    creatorName: safeCreatorName,
    questionCount: sanitizedQuestions.length,
    positiveMarks: safePositive,
    negativeMarks: safeNegative,
    durationSeconds: safeDuration,
    questionOrder: input.questionOrder,
    optionOrder: input.optionOrder,
    status: 'active',
    questions: sanitizedQuestions,
    entryCount: 0,
    hasSeparatePayload: true,
    createdAtMs: nowMs,
    expiresAtMs,
  };

  roomMetaCache.set(challengeId, createdRoom);
  questionsCache.set(challengeId, sanitizedQuestions);
  myChallengesCache.clear();
  return createdRoom;
}

export async function fetchChallengeByCode(code: string): Promise<ChallengeRoom | null> {
  const cached = roomMetaCache.get(code);
  if (cached !== undefined) {
    if (cached && isChallengeExpired(cached.expiresAtMs)) {
      roomMetaCache.delete(code);
      return cached;
    }
    return cached;
  }

  return singleflight.run(`room:${code}`, async () => {
    const path = `challenges/${code}`;
    try {
      const snap = await getDoc(doc(db, 'challenges', code));
      if (!snap.exists()) {
        roomMetaCache.set(code, null, 10_000);
        return null;
      }
      const mapped = mapChallengeDoc(snap.data() as Record<string, unknown>);
      roomMetaCache.set(code, mapped);
      if (mapped.questions.length > 0) {
        questionsCache.set(code, mapped.questions);
      }
      return mapped;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  });
}

/**
 * Lazy-loads the split question payload only when a participant starts or practices
 * the challenge. Cached for 5 minutes and deduplicated via singleflight.
 */
export async function fetchChallengeQuestions(room: ChallengeRoom): Promise<Question[]> {
  if (room.questions.length > 0) {
    questionsCache.set(room.challengeId, room.questions);
    return room.questions;
  }
  const cached = questionsCache.get(room.challengeId);
  if (cached && cached.length > 0) {
    return cached;
  }

  return singleflight.run(`questions:${room.challengeId}`, async () => {
    const path = `challenges/${room.challengeId}/payload/questions`;
    try {
      const snap = await getDoc(doc(db, 'challenges', room.challengeId, 'payload', 'questions'));
      if (!snap.exists()) {
        throw new Error('Challenge questions could not be found. This link may have expired.');
      }
      const data = snap.data() as Record<string, unknown>;
      const questions = hydrateQuestionsFromStorage(data.questions);
      questionsCache.set(room.challengeId, questions);
      return questions;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  });
}

/**
 * Fetches compact hosted challenge metadata (<= 25 docs), filters out expired (>24h)
 * links, and schedules safe background batch deletion of expired documents.
 */
export async function fetchMyChallenges(forceRefresh = false): Promise<ChallengeRoom[]> {
  const user = auth.currentUser;
  if (!user) return [];

  const cacheKey = `mine:${user.uid}`;
  if (!forceRefresh) {
    const cached = myChallengesCache.get(cacheKey);
    if (cached) {
      return cached.filter((room) => !isChallengeExpired(room.expiresAtMs));
    }
  }

  return singleflight.run(cacheKey, async () => {
    const path = 'challenges';
    try {
      const q = query(
        collection(db, path),
        where('creatorUid', '==', user.uid),
        limit(CHALLENGE_LIST_LIMIT)
      );
      const snap = await getDocs(q);
      const all = snap.docs
        .map((d) => mapChallengeDoc(d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);

      const now = Date.now();
      const activeRooms: ChallengeRoom[] = [];
      const expiredRooms: { id: string; hasSeparatePayload: boolean }[] = [];
      for (const room of all) {
        if (isChallengeExpired(room.expiresAtMs, now)) {
          expiredRooms.push({
            id: room.challengeId,
            hasSeparatePayload: Boolean(room.hasSeparatePayload),
          });
        } else {
          activeRooms.push(room);
          roomMetaCache.set(room.challengeId, room);
        }
      }

      myChallengesCache.set(cacheKey, activeRooms);

      // Background sweep of expired challenge rooms (never blocks UI render)
      if (expiredRooms.length > 0) {
        void Promise.allSettled(
          expiredRooms.map((r) => deleteChallengeRoom(r.id, r.hasSeparatePayload))
        );
      }

      return activeRooms;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  });
}

export async function closeChallengeRoom(challengeId: string): Promise<void> {
  const path = `challenges/${challengeId}`;
  try {
    await updateDoc(doc(db, 'challenges', challengeId), {
      status: 'closed',
      closedAt: serverTimestamp(),
    });
    invalidateChallengeCaches(challengeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Deletes a challenge room along with its split payload doc (when present) and entries
 * subcollection in safe chunked writeBatches (max 450 operations per batch).
 */
export async function deleteChallengeRoom(
  challengeId: string,
  hasSeparatePayload?: boolean
): Promise<void> {
  const path = `challenges/${challengeId}`;
  try {
    const cachedRoom = roomMetaCache.get(challengeId);
    const shouldDeletePayload =
      hasSeparatePayload !== undefined
        ? hasSeparatePayload
        : cachedRoom
          ? Boolean(cachedRoom.hasSeparatePayload)
          : true;

    // 1. Collect subcollection refs (entries + optional split payload doc) before removing parent
    const deleteRefs = [];
    if (shouldDeletePayload) {
      deleteRefs.push(doc(db, 'challenges', challengeId, 'payload', 'questions'));
    }

    try {
      const entriesSnap = await getDocs(
        query(collection(db, 'challenges', challengeId, 'entries'), limit(500))
      );
      for (const d of entriesSnap.docs) {
        deleteRefs.push(d.ref);
      }
    } catch {
      // Proceed to deleting payload and parent even if entries are empty/inaccessible
    }

    // Commit subcollection deletes first, then parent doc
    for (const chunk of chunkArray(deleteRefs, 450)) {
      const batch = writeBatch(db);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    const parentBatch = writeBatch(db);
    parentBatch.delete(doc(db, 'challenges', challengeId));
    await parentBatch.commit();

    invalidateChallengeCaches(challengeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Safely attempts to purge a challenge when a user lands on a link older than 24h.
 */
export async function purgeExpiredChallenge(room: ChallengeRoom): Promise<void> {
  if (!isChallengeExpired(room.expiresAtMs)) return;
  try {
    await deleteChallengeRoom(room.challengeId, Boolean(room.hasSeparatePayload));
  } catch {
    // Ignore cleanup race conditions if another client already deleted it
  }
}

/**
 * Atomically submits the player's official leaderboard entry AND increments the
 * denormalized entryCount on the parent room in a single writeBatch.
 */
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
  if (isChallengeExpired(challenge.expiresAtMs)) {
    throw new Error('This challenge link has expired (valid for 24 hours).');
  }

  const path = `challenges/${challenge.challengeId}/entries/${user.uid}`;
  const safeTime = Math.max(0, Math.min(86400, Math.round(timeTakenSeconds)));
  const expiresAtTs = Timestamp.fromMillis(challenge.expiresAtMs);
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
    expiresAt: expiresAtTs,
  };

  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'challenges', challenge.challengeId, 'entries', user.uid),
      entryPayload
    );
    batch.update(doc(db, 'challenges', challenge.challengeId), {
      entryCount: increment(1),
    });
    await batch.commit();
    invalidateChallengeCaches(challenge.challengeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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
        roomMetaCache.set(challengeId, null, 10_000);
        onChange(null);
        return;
      }
      const mapped = mapChallengeDoc(snap.data() as Record<string, unknown>);
      roomMetaCache.set(challengeId, mapped);
      if (mapped.questions.length > 0) {
        questionsCache.set(challengeId, mapped.questions);
      }
      onChange(mapped);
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

export interface LeaderboardPage {
  entries: ChallengeEntry[];
  lastDoc: DocumentSnapshot | null;
  hasMore: boolean;
}

/**
 * Live listener for top leaderboard page, ordered server-side by single indexed
 * field (obtainedMarks desc) to avoid requiring manual composite indexes.
 */
export function subscribeToChallengeEntries(
  challengeId: string,
  onChange: (page: LeaderboardPage) => void,
  onError: (err: Error) => void,
  pageSize = LEADERBOARD_PAGE_SIZE
): Unsubscribe {
  const path = `challenges/${challengeId}/entries`;
  const liveQuery = query(
    collection(db, path),
    orderBy('obtainedMarks', 'desc'),
    limit(pageSize)
  );
  return onSnapshot(
    liveQuery,
    (snapshot) => {
      const mapped = snapshot.docs.map((d) => mapEntryDoc(d.data() as Record<string, unknown>));
      onChange({
        entries: sortLeaderboardEntries(mapped),
        lastDoc: snapshot.docs[snapshot.docs.length - 1] ?? null,
        hasMore: snapshot.docs.length >= pageSize,
      });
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

/**
 * Cursor-paginated one-time fetch for additional leaderboard entries below the top page.
 */
export async function fetchMoreChallengeEntries(
  challengeId: string,
  afterDoc: DocumentSnapshot,
  pageSize = LEADERBOARD_PAGE_SIZE
): Promise<LeaderboardPage> {
  const path = `challenges/${challengeId}/entries`;
  try {
    const nextQuery = query(
      collection(db, path),
      orderBy('obtainedMarks', 'desc'),
      startAfter(afterDoc),
      limit(pageSize)
    );
    const snap = await getDocs(nextQuery);
    const mapped = snap.docs.map((d) => mapEntryDoc(d.data() as Record<string, unknown>));
    return {
      entries: mapped,
      lastDoc: snap.docs[snap.docs.length - 1] ?? null,
      hasMore: snap.docs.length >= pageSize,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
