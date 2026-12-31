import type { Exam, ExamAttempt, SourceDocument } from '../types';
import {
  compactLocalDocuments,
  createDebouncedSaver,
  pruneLocalAttempts,
} from './dbOptimizer';

const STORAGE_KEYS = {
  documents: 'mcq_arena_v1_documents',
  exams: 'mcq_arena_v1_exams',
  attempts: 'mcq_arena_v1_attempts',
  theme: 'mcq_arena_v1_theme',
  tutorialSeen: 'mcq_arena_v1_tutorial_seen',
  snow: 'mcq_arena_v1_snow',
  cookiesPref: 'mcq_arena_v1_cookies_pref',
  cookieCount: 'mcq_arena_v1_cookie_count',
  feedback: 'mcq_arena_v1_feedback',
} as const;

export type ThemeMode = 'light' | 'dark';
export type CookiePreference = 'accepted' | 'declined' | null;

export interface FeedbackEntry {
  rating: string;
  note: string;
  createdAt: string;
}

export interface PersistedStore {
  documents: SourceDocument[];
  exams: Exam[];
  attempts: ExamAttempt[];
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) && Array.isArray(fallback)) {
      return fallback;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadStore(): PersistedStore {
  if (typeof window === 'undefined') {
    return { documents: [], exams: [], attempts: [] };
  }
  return {
    documents: safeReadJson<SourceDocument[]>(STORAGE_KEYS.documents, []),
    exams: safeReadJson<Exam[]>(STORAGE_KEYS.exams, []),
    attempts: safeReadJson<ExamAttempt[]>(STORAGE_KEYS.attempts, []),
  };
}

export function saveDocuments(documents: SourceDocument[]): boolean {
  if (typeof window === 'undefined') return false;
  const compacted = compactLocalDocuments(documents, 40, 2);
  if (safeWriteJson(STORAGE_KEYS.documents, compacted)) return true;
  // QuotaExceeded fallback: strip all extracted raw text and keep latest 15
  return safeWriteJson(STORAGE_KEYS.documents, compactLocalDocuments(documents, 15, 0));
}

export function saveExams(exams: Exam[]): boolean {
  if (typeof window === 'undefined') return false;
  const bounded = exams.slice(0, 60);
  if (safeWriteJson(STORAGE_KEYS.exams, bounded)) return true;
  return safeWriteJson(STORAGE_KEYS.exams, exams.slice(0, 20));
}

export function saveAttempts(attempts: ExamAttempt[]): boolean {
  if (typeof window === 'undefined') return false;
  const pruned = pruneLocalAttempts(attempts, 120);
  if (safeWriteJson(STORAGE_KEYS.attempts, pruned)) return true;
  return safeWriteJson(STORAGE_KEYS.attempts, pruneLocalAttempts(attempts, 40));
}

const documentsSaver = createDebouncedSaver<SourceDocument[]>(
  (docs) => void saveDocuments(docs),
  600
);
const examsSaver = createDebouncedSaver<Exam[]>((exams) => void saveExams(exams), 600);
const attemptsSaver = createDebouncedSaver<ExamAttempt[]>(
  (attempts) => void saveAttempts(attempts),
  800
);

export function scheduleSaveDocuments(documents: SourceDocument[]): void {
  documentsSaver.schedule(documents);
}

export function scheduleSaveExams(exams: Exam[]): void {
  examsSaver.schedule(exams);
}

export function scheduleSaveAttempts(attempts: ExamAttempt[]): void {
  attemptsSaver.schedule(attempts);
}

export function flushAllPendingSaves(): void {
  documentsSaver.flush();
  examsSaver.flush();
  attemptsSaver.flush();
}

export function loadTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem(STORAGE_KEYS.theme) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: ThemeMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.theme, theme);
  } catch {
    // Ignore storage write errors
  }
}

export function loadTutorialSeen(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(STORAGE_KEYS.tutorialSeen) === 'true';
  } catch {
    return true;
  }
}

export function saveTutorialSeen(seen: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.tutorialSeen, seen ? 'true' : 'false');
  } catch {
    // Ignore storage write errors
  }
}

export function loadSnowEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const val = window.localStorage.getItem(STORAGE_KEYS.snow);
    return val === null ? false : val === 'true';
  } catch {
    return false;
  }
}

export function saveSnowEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.snow, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage write errors
  }
}

export function loadCookiePreference(): CookiePreference {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(STORAGE_KEYS.cookiesPref);
    return val === 'accepted' || val === 'declined' ? val : null;
  } catch {
    return null;
  }
}

export function saveCookiePreference(pref: Exclude<CookiePreference, null>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.cookiesPref, pref);
  } catch {
    // Ignore storage write errors
  }
}

export function loadCookieCount(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const val = Number(window.localStorage.getItem(STORAGE_KEYS.cookieCount));
    return Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

export function saveCookieCount(count: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.cookieCount, String(Math.max(0, Math.floor(count))));
  } catch {
    // Ignore storage write errors
  }
}

export function saveFeedbackEntry(entry: FeedbackEntry): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = safeReadJson<FeedbackEntry[]>(STORAGE_KEYS.feedback, []);
    safeWriteJson(STORAGE_KEYS.feedback, [entry, ...existing].slice(0, 20));
  } catch {
    // Ignore storage write errors
  }
}
