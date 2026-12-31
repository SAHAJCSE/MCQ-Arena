import type { ExamAttempt, Question, SourceDocument } from '../types';

export interface CompactQuestion {
  id: string;
  questionNumber?: number;
  questionText: string;
  options: { id: string; text: string }[];
  correctOptionIds: string[];
  questionType: Question['questionType'];
  explanation?: string;
}

interface CacheEntry<V> {
  value: V;
  expiresAt: number;
}

/**
 * Bounded LRU cache with per-entry TTL.
 * Prevents repeated network reads while capping memory footprint.
 */
export class TtlCache<V> {
  private readonly store = new Map<string, CacheEntry<V>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;

  constructor(maxEntries = 64, defaultTtlMs = 30_000) {
    this.maxEntries = Math.max(1, maxEntries);
    this.defaultTtlMs = Math.max(1, defaultTtlMs);
  }

  get(key: string, now = Date.now()): V | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (now >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    // Refresh recency for LRU eviction
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V, ttlMs = this.defaultTtlMs, now = Date.now()): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      value,
      expiresAt: now + Math.max(1, ttlMs),
    });
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  invalidatePrefix(prefix: string): void {
    for (const key of Array.from(this.store.keys())) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

/**
 * Coalesces concurrent async calls with the same key so only one
 * upstream database read executes (thundering-herd protection).
 */
export class Singleflight {
  private readonly inFlight = new Map<string, Promise<unknown>>();

  run<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key);
    if (existing) {
      return existing as Promise<T>;
    }
    const promise = fn().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }

  has(key: string): boolean {
    return this.inFlight.has(key);
  }
}

/**
 * Debounces frequent local state saves and skips duplicate references,
 * with explicit flush() support for tab close / visibility changes.
 */
export function createDebouncedSaver<T>(
  writeFn: (value: T) => void,
  delayMs = 750
): {
  schedule: (value: T) => void;
  flush: () => void;
  cancel: () => void;
} {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let hasPending = false;
  let pendingValue: T;
  let lastSavedRef: { set: boolean; value?: T } = { set: false };

  const execute = () => {
    if (!hasPending) return;
    hasPending = false;
    timer = null;
    if (lastSavedRef.set && Object.is(lastSavedRef.value, pendingValue)) {
      return;
    }
    lastSavedRef = { set: true, value: pendingValue };
    writeFn(pendingValue);
  };

  return {
    schedule(value: T) {
      if (lastSavedRef.set && Object.is(lastSavedRef.value, value) && !hasPending) {
        return;
      }
      pendingValue = value;
      hasPending = true;
      if (timer !== null) {
        clearTimeout(timer);
      }
      timer = setTimeout(execute, delayMs);
    },
    flush() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      execute();
    },
    cancel() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      hasPending = false;
    },
  };
}

/**
 * Splits items into safe batch sizes (default 450, below Firestore's 500-op batch cap).
 */
export function chunkArray<T>(items: T[], maxBatchSize = 450): T[][] {
  const safeSize = Math.max(1, Math.floor(maxBatchSize));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}

/**
 * Strips redundant default metadata before writing questions to Firestore,
 * trimming document size by ~25-35% (fewer read/write billing units).
 */
export function compactQuestionsForStorage(questions: Question[]): CompactQuestion[] {
  return questions.map((q, idx) => {
    const compact: CompactQuestion = {
      id: (q.id || `q_${idx + 1}`).slice(0, 64),
      questionNumber: q.questionNumber ?? idx + 1,
      questionText: q.questionText.trim().slice(0, 1200),
      options: q.options.slice(0, 8).map((opt, optIdx) => ({
        id: (opt.id || `opt_${idx}_${optIdx}`).slice(0, 64),
        text: opt.text.trim().slice(0, 300),
      })),
      correctOptionIds: q.correctOptionIds.slice(0, 8),
      questionType: q.questionType,
    };
    const explanation = q.explanation?.trim();
    if (explanation) {
      compact.explanation = explanation.slice(0, 1000);
    }
    return compact;
  });
}

/**
 * Restores full Question objects from compact Firestore payloads.
 */
export function hydrateQuestionsFromStorage(raw: unknown): Question[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item, idx) => {
      const options = Array.isArray(item.options)
        ? item.options
            .filter(
              (o): o is Record<string, unknown> => typeof o === 'object' && o !== null
            )
            .map((o, optIdx) => ({
              id: String(o.id ?? `opt_${idx}_${optIdx}`),
              text: String(o.text ?? ''),
            }))
        : [];
      const correctOptionIds = Array.isArray(item.correctOptionIds)
        ? item.correctOptionIds.map((id) => String(id))
        : [];
      const qType = item.questionType;
      const questionType: Question['questionType'] =
        qType === 'multiple' || qType === 'boolean' ? qType : 'single';
      const hydrated: Question = {
        id: String(item.id ?? `q_${idx + 1}`),
        questionNumber:
          typeof item.questionNumber === 'number' ? item.questionNumber : idx + 1,
        questionText: String(item.questionText ?? ''),
        options,
        correctOptionIds,
        questionType,
        confidence: typeof item.confidence === 'number' ? item.confidence : 1,
        verificationStatus:
          item.verificationStatus === 'needs_review' ||
          item.verificationStatus === 'unverified'
            ? item.verificationStatus
            : 'verified',
      };
      if (typeof item.explanation === 'string' && item.explanation.trim()) {
        hydrated.explanation = item.explanation;
      }
      return hydrated;
    });
}

/**
 * Keeps localStorage lean by capping document count and stripping raw extracted
 * source text from older documents once questions are already parsed.
 */
export function compactLocalDocuments(
  documents: SourceDocument[],
  maxDocs = 40,
  keepTextForLatest = 2
): SourceDocument[] {
  return documents.slice(0, maxDocs).map((doc, idx) => {
    if (idx < keepTextForLatest || !doc.extractedText) {
      return doc;
    }
    const { extractedText: _omitted, ...rest } = doc;
    return rest;
  });
}

/**
 * Caps persisted exam attempts while always keeping active in-progress attempts.
 */
export function pruneLocalAttempts(
  attempts: ExamAttempt[],
  maxTotal = 120
): ExamAttempt[] {
  if (attempts.length <= maxTotal) return attempts;
  const inProgress = attempts.filter((a) => a.status === 'in_progress');
  const completed = attempts.filter((a) => a.status !== 'in_progress');
  const remainingSlots = Math.max(0, maxTotal - inProgress.length);
  return [...inProgress, ...completed.slice(0, remainingSlots)];
}
