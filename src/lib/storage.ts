import type { Exam, ExamAttempt, SourceDocument } from '../types';

const STORAGE_KEYS = {
  documents: 'mcq_arena_v1_documents',
  exams: 'mcq_arena_v1_exams',
  attempts: 'mcq_arena_v1_attempts',
  theme: 'mcq_arena_v1_theme',
  tutorialSeen: 'mcq_arena_v1_tutorial_seen',
} as const;

export type ThemeMode = 'light' | 'dark';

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
  return safeWriteJson(STORAGE_KEYS.documents, documents);
}

export function saveExams(exams: Exam[]): boolean {
  if (typeof window === 'undefined') return false;
  return safeWriteJson(STORAGE_KEYS.exams, exams);
}

export function saveAttempts(attempts: ExamAttempt[]): boolean {
  if (typeof window === 'undefined') return false;
  return safeWriteJson(STORAGE_KEYS.attempts, attempts);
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
