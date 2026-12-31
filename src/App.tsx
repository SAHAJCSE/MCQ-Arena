import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AlertCircle, Github, X } from 'lucide-react';
import type {
  ActiveExtractionState,
  AppScreen,
  ChallengeRoom,
  Exam,
  ExamAttempt,
  ExamConfig,
  Question,
  SourceDocument,
} from './types';
import {
  createExamAttempt,
  evaluateAttempt,
  markDuplicateQuestions,
} from './lib/examEngine';
import { parseCsvMcqs, parseStructuredTextMcqs } from './lib/localParser';
import { extractDocxTextOffline, extractPdfTextOffline } from './lib/offlineExtractor';
import { buildSamplePack } from './lib/sampleData';
import {
  flushAllPendingSaves,
  loadSnowEnabled,
  loadStore,
  loadTheme,
  loadTutorialSeen,
  saveSnowEnabled,
  saveTheme,
  saveTutorialSeen,
  scheduleSaveAttempts,
  scheduleSaveDocuments,
  scheduleSaveExams,
  type ThemeMode,
} from './lib/storage';
import {
  createChallengeRoom,
  fetchChallengeByCode,
  submitChallengeEntry,
  type CreateChallengeInput,
} from './lib/challengeService';
import { normalizeChallengeCode } from './lib/challengeUtils';
import { auth, formatAuthError, signInWithGoogle } from './lib/firebase';
import { useOnlineStatus } from './hooks/usePWA';
import { TopBar } from './components/TopBar';
import { TutorialModal } from './components/TutorialModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SnowEffect } from './components/SnowEffect';
import { SplashLoader } from './components/SplashLoader';
import { HomeScreen } from './components/HomeScreen';
import { ProcessingScreen } from './components/ProcessingScreen';
import { ExtractionPreviewScreen } from './components/ExtractionPreviewScreen';
import { QuestionEditorModal } from './components/QuestionEditorModal';
import { ExamConfigScreen } from './components/ExamConfigScreen';
import { ExamScreen } from './components/ExamScreen';
import { ConfirmSubmitScreen } from './components/ConfirmSubmitScreen';
import { ResultsScreen } from './components/ResultsScreen';
import { AnswerReviewScreen } from './components/AnswerReviewScreen';
import { HistoryScreen } from './components/HistoryScreen';
import { ChallengeHubScreen } from './components/ChallengeHubScreen';
import { ChallengeRoomScreen } from './components/ChallengeRoomScreen';
import { ShareChallengeModal } from './components/ShareChallengeModal';

const SUPPORTED_EXT_RE = /\.(pdf|docx|txt|csv|jpg|jpeg|png|webp)$/i;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file contents.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read file contents.'));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read text file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read text file.'));
    reader.readAsText(file);
  });
}

function inferMimeType(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.csv')) return 'text/csv';
  return 'text/plain';
}

function deriveTitleFromFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return withoutExt || 'Practice Exam';
}

export default function App() {
  const initialStore = useMemo(() => loadStore(), []);
  const [documents, setDocuments] = useState<SourceDocument[]>(initialStore.documents);
  const [exams, setExams] = useState<Exam[]>(initialStore.exams);
  const [attempts, setAttempts] = useState<ExamAttempt[]>(initialStore.attempts);

  const initialInviteCode = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return normalizeChallengeCode(window.location.search);
  }, []);

  const [screen, setScreen] = useState<AppScreen>(
    initialInviteCode ? 'challenge_room' : 'home'
  );
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(
    () => !initialInviteCode && !loadTutorialSeen()
  );
  const [showSplash, setShowSplash] = useState<boolean>(() => !initialInviteCode);
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => loadSnowEnabled());
  const isOnline = useOnlineStatus();

  // Optional Firebase Auth & Challenge Mode state (solo mode remains login-free)
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeChallengeCode, setActiveChallengeCode] = useState<string | null>(
    initialInviteCode
  );
  const [activeChallengeRoom, setActiveChallengeRoom] = useState<ChallengeRoom | null>(null);
  const activeChallengeRoomRef = useRef<ChallengeRoom | null>(null);
  const [shareModalRoom, setShareModalRoom] = useState<ChallengeRoom | null>(null);
  const [creatingChallenge, setCreatingChallenge] = useState(false);
  const [challengeActionError, setChallengeActionError] = useState<string | null>(null);
  const [challengeSyncState, setChallengeSyncState] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle');
  const submittedChallengeAttemptsRef = useRef<Set<string>>(new Set());

  // Active workspace draft (extracted questions waiting to be reviewed/configured)
  const [activeDoc, setActiveDoc] = useState<SourceDocument | null>(null);
  const [draftQuestions, setDraftQuestions] = useState<Question[]>([]);
  const [extractionWarnings, setExtractionWarnings] = useState<string[]>([]);
  const [editingQuestion, setEditingQuestion] = useState<Question | null | undefined>(
    undefined
  ); // undefined = closed, null = creating new

  // Active exam configuration target
  const [configuringExamId, setConfiguringExamId] = useState<string | null>(null);
  const [activeExamId, setActiveExamId] = useState<string | null>(null);
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);

  // Transient selection while answering current question (never leaks correct answer)
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);

  // Processing state & retry payload
  const [processingState, setProcessingState] = useState<ActiveExtractionState>({
    fileName: '',
    fileType: '',
    progress: 0,
    stageLabel: '',
    method: 'local',
  });
  const lastUploadRef = useRef<{ files?: File[]; paste?: { text: string; title: string; useAi: boolean } } | null>(null);

  useEffect(() => {
    scheduleSaveDocuments(documents);
  }, [documents]);

  useEffect(() => {
    scheduleSaveExams(exams);
  }, [exams]);

  useEffect(() => {
    scheduleSaveAttempts(attempts);
  }, [attempts]);

  useEffect(() => {
    const flush = () => flushAllPendingSaves();
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', handleVisibility);
      flush();
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0B0B0F' : '#FFFFFF');
    }
  }, [theme]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    activeChallengeRoomRef.current = activeChallengeRoom;
  }, [activeChallengeRoom]);

  const clearChallengeQueryParam = useCallback(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.has('challenge')) {
      url.searchParams.delete('challenge');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  }, []);

  const ensureSignedInForChallenge = useCallback(async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    try {
      const signedIn = await signInWithGoogle();
      return signedIn;
    } catch (err) {
      setChallengeActionError(formatAuthError(err));
      return null;
    }
  }, []);

  const handleOpenChallengeRoom = useCallback((code: string) => {
    setChallengeActionError(null);
    setActiveChallengeCode(code);
    setScreen('challenge_room');
  }, []);

  const handleNavigateTopBar = useCallback(
    (target: 'home' | 'challenge' | 'history') => {
      clearChallengeQueryParam();
      setChallengeActionError(null);
      setScreen(target);
    },
    [clearChallengeQueryParam]
  );

  const handleCreateChallenge = useCallback(
    async (input: Omit<CreateChallengeInput, 'creatorName'>): Promise<boolean> => {
      setChallengeActionError(null);
      if (!navigator.onLine) {
        setChallengeActionError('Challenge mode needs an internet connection.');
        return false;
      }
      setCreatingChallenge(true);
      try {
        const currentUser = await ensureSignedInForChallenge();
        if (!currentUser) return false;
        const room = await createChallengeRoom({
          ...input,
          creatorName: currentUser.displayName || 'Host',
        });
        setShareModalRoom(room);
        return true;
      } catch (err) {
        setChallengeActionError(
          err instanceof Error
            ? err.message
            : 'Could not create challenge link. Please try again.'
        );
        return false;
      } finally {
        setCreatingChallenge(false);
      }
    },
    [ensureSignedInForChallenge]
  );

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleToggleSnow = useCallback(() => {
    setSnowEnabled((prev) => {
      const next = !prev;
      saveSnowEnabled(next);
      return next;
    });
  }, []);

  const handleCloseTutorial = useCallback(() => {
    saveTutorialSeen(true);
    setTutorialOpen(false);
  }, []);

  const handleOpenTutorial = useCallback(() => {
    setScreen('home');
    setTutorialOpen(true);
  }, []);

  const activeExam = useMemo(
    () => exams.find((e) => e.id === activeExamId) ?? null,
    [exams, activeExamId]
  );

  const activeAttempt = useMemo(
    () => attempts.find((a) => a.id === activeAttemptId) ?? null,
    [attempts, activeAttemptId]
  );

  const interruptedAttempt = useMemo(() => {
    return (
      [...attempts]
        .filter((a) => a.status === 'in_progress')
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null
    );
  }, [attempts]);

  const configuringExam = useMemo(
    () => (configuringExamId ? exams.find((e) => e.id === configuringExamId) ?? null : null),
    [exams, configuringExamId]
  );

  const finalizeAttempt = useCallback(
    (attemptId: string) => {
      const targetAttempt = attempts.find((a) => a.id === attemptId);
      if (!targetAttempt) return;
      const exam = exams.find((e) => e.id === targetAttempt.examId);
      if (!exam) return;

      const questionMap = new Map(exam.questions.map((q) => [q.id, q]));
      const orderedQuestions = targetAttempt.questionIds
        .map((id) => questionMap.get(id))
        .filter((q): q is Question => Boolean(q));

      const result = evaluateAttempt(
        orderedQuestions,
        targetAttempt.answers,
        targetAttempt.configSnapshot.positiveMarks,
        targetAttempt.configSnapshot.negativeMarks
      );

      setAttempts((prev) =>
        prev.map((a) =>
          a.id === attemptId
            ? {
                ...a,
                status: 'completed',
                submittedAt: new Date().toISOString(),
                result,
              }
            : a
        )
      );
      setSelectedOptionIds([]);
      setScreen('results');

      if (
        targetAttempt.challengeCode &&
        !targetAttempt.challengeSubmitted &&
        !submittedChallengeAttemptsRef.current.has(targetAttempt.id)
      ) {
        submittedChallengeAttemptsRef.current.add(targetAttempt.id);
        const code = targetAttempt.challengeCode;
        const startedMs = Date.parse(targetAttempt.startedAt);
        const timeTakenSeconds = Number.isFinite(startedMs)
          ? Math.max(0, Math.round((Date.now() - startedMs) / 1000))
          : 0;
        const displayName =
          targetAttempt.challengeDisplayName || user?.displayName || 'Player';

        setChallengeSyncState('saving');
        void (async () => {
          try {
            const room =
              activeChallengeRoomRef.current?.challengeId === code
                ? activeChallengeRoomRef.current
                : await fetchChallengeByCode(code);
            if (!room) {
              throw new Error('Challenge room not found.');
            }
            await submitChallengeEntry(room, displayName, result, timeTakenSeconds);
            setAttempts((prev) =>
              prev.map((a) =>
                a.id === targetAttempt.id ? { ...a, challengeSubmitted: true } : a
              )
            );
            setChallengeSyncState('saved');
          } catch {
            submittedChallengeAttemptsRef.current.delete(targetAttempt.id);
            setChallengeSyncState('error');
          }
        })();
      } else {
        setChallengeSyncState('idle');
      }
    },
    [attempts, exams, user?.displayName]
  );

  // Optional exam countdown timer
  useEffect(() => {
    if (screen !== 'exam' || !activeAttempt || activeAttempt.status !== 'in_progress') {
      return;
    }
    if (activeAttempt.remainingSeconds === undefined) return;

    const timer = window.setInterval(() => {
      setAttempts((prev) => {
        const current = prev.find((a) => a.id === activeAttempt.id);
        if (!current || current.status !== 'in_progress' || current.remainingSeconds === undefined) {
          return prev;
        }
        const nextSec = Math.max(0, current.remainingSeconds - 1);
        return prev.map((a) =>
          a.id === current.id ? { ...a, remainingSeconds: nextSec } : a
        );
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [screen, activeAttempt?.id, activeAttempt?.status, activeAttempt?.remainingSeconds !== undefined]);

  // Auto-submit when timer expires
  useEffect(() => {
    if (
      screen === 'exam' &&
      activeAttempt &&
      activeAttempt.status === 'in_progress' &&
      activeAttempt.remainingSeconds === 0
    ) {
      finalizeAttempt(activeAttempt.id);
    }
  }, [screen, activeAttempt, finalizeAttempt]);

  const runPasteExtraction = useCallback(
    async (text: string, title: string, useAi: boolean) => {
      lastUploadRef.current = { paste: { text, title, useAi } };
      setExtractionWarnings([]);
      setScreen('processing');
      setProcessingState({
        fileName: title,
        fileType: 'text/plain',
        progress: 25,
        stageLabel: useAi ? 'Sending text for AI extraction' : 'Parsing questions locally',
        method: useAi ? 'ai' : 'local',
      });

      const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      if (!useAi) {
        const parsed = parseStructuredTextMcqs(text, docId);
        if (parsed.length === 0) {
          setProcessingState((prev) => ({
            ...prev,
            progress: 100,
            error:
              'No multiple-choice questions were detected. Include numbered questions (1. ...) and options (A) ... B) ...), or try AI extraction.',
          }));
          return;
        }

        const doc: SourceDocument = {
          id: docId,
          fileName: title,
          fileType: 'text/plain',
          fileSize: text.length,
          processingStatus: 'ready',
          extractedQuestionCount: parsed.length,
          extractedText: text,
          extractionMethod: 'local',
          createdAt: new Date().toISOString(),
        };
        setDocuments((prev) => [doc, ...prev]);
        setActiveDoc(doc);
        setDraftQuestions(parsed);
        setConfiguringExamId(null);
        setScreen('preview');
        return;
      }

      try {
        setProcessingState((prev) => ({
          ...prev,
          progress: 55,
          stageLabel: 'Identifying questions and answer keys',
        }));

        const response = await fetch('/api/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: title,
            mimeType: 'text/plain',
            rawText: text,
          }),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          sourceDocumentId?: string;
          extractedText?: string;
          questions?: Question[];
          warnings?: string[];
          error?: string;
        };

        if (!response.ok || !payload.questions) {
          throw new Error(payload.error || 'AI extraction failed. Please try again.');
        }

        const merged = markDuplicateQuestions(payload.questions);
        const doc: SourceDocument = {
          id: payload.sourceDocumentId ?? docId,
          fileName: title,
          fileType: 'text/plain',
          fileSize: text.length,
          processingStatus: 'ready',
          extractedQuestionCount: merged.length,
          extractedText: payload.extractedText || text,
          extractionMethod: 'ai',
          createdAt: new Date().toISOString(),
        };
        setDocuments((prev) => [doc, ...prev]);
        setActiveDoc(doc);
        setDraftQuestions(merged);
        setExtractionWarnings(payload.warnings ?? []);
        setConfiguringExamId(null);
        setScreen('preview');
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Could not extract questions from text.';
        setProcessingState((prev) => ({
          ...prev,
          progress: 100,
          error: message,
        }));
      }
    },
    []
  );

  const runFileExtraction = useCallback(async (files: File[]) => {
    lastUploadRef.current = { files };
    setExtractionWarnings([]);
    setUploadError(null);

    if (files.length === 0) return;

    for (const file of files) {
      if (/\.doc$/i.test(file.name)) {
        setUploadError(
          `"${file.name}" is a legacy .doc file. Save it as .docx or .pdf and upload again.`
        );
        return;
      }
      if (!SUPPORTED_EXT_RE.test(file.name)) {
        setUploadError(
          `"${file.name}" is not supported. Upload PDF, DOCX, TXT, CSV, JPG, PNG, or WEBP.`
        );
        return;
      }
      if (file.size === 0) {
        setUploadError(`"${file.name}" appears empty.`);
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setUploadError(`"${file.name}" exceeds the 15 MB limit.`);
        return;
      }
    }

    const displayName =
      files.length === 1 ? files[0].name : `${files.length} uploaded files`;
    const allLocalText = files.every((f) => /\.(txt|csv)$/i.test(f.name));
    let usedAi = false;

    setScreen('processing');
    setProcessingState({
      fileName: displayName,
      fileType: inferMimeType(files[0]),
      progress: 18,
      stageLabel: allLocalText ? 'Reading text locally' : 'Extracting text on your device',
      method: 'local',
    });

    const combinedQuestions: Question[] = [];
    const combinedWarnings: string[] = [];
    const combinedTextParts: string[] = [];

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const stepStart = Math.round((i / files.length) * 70) + 20;
        const lower = file.name.toLowerCase();

        setProcessingState((prev) => ({
          ...prev,
          progress: stepStart,
          stageLabel: `Reading ${file.name} (${i + 1}/${files.length})`,
        }));

        if (lower.endsWith('.txt') || lower.endsWith('.csv')) {
          const text = await readFileAsText(file);
          if (!text.trim()) {
            combinedWarnings.push(`"${file.name}" contained no readable text.`);
            continue;
          }
          combinedTextParts.push(text.trim());
          const qs = lower.endsWith('.csv')
            ? parseCsvMcqs(text, `doc_${Date.now()}_${i}`)
            : parseStructuredTextMcqs(text, `doc_${Date.now()}_${i}`);
          combinedQuestions.push(...qs);
          if (qs.length === 0) {
            combinedWarnings.push(
              `No structured MCQs matched in "${file.name}". Check the Extracted text tab or add questions manually.`
            );
          }
        } else if (lower.endsWith('.pdf') || lower.endsWith('.docx')) {
          let localText = '';
          try {
            localText = lower.endsWith('.pdf')
              ? await extractPdfTextOffline(file)
              : await extractDocxTextOffline(file);
          } catch {
            localText = '';
          }

          if (localText.trim()) {
            const localQs = parseStructuredTextMcqs(localText, `doc_${Date.now()}_${i}`);
            const hasCompleteMcq = localQs.some((q) => q.options.length >= 2);
            if (hasCompleteMcq) {
              combinedTextParts.push(localText.trim());
              combinedQuestions.push(...localQs);
              continue;
            }
            // Offline mode: return extracted raw text instead of failing
            if (!navigator.onLine) {
              combinedTextParts.push(localText.trim());
              if (localQs.length > 0) {
                combinedQuestions.push(...localQs);
              }
              combinedWarnings.push(
                `Extracted text offline from "${file.name}". No complete numbered MCQs matched automatically — view the Extracted text tab or add options manually.`
              );
              continue;
            }
          } else if (!navigator.onLine) {
            throw new Error(
              `"${file.name}" appears to be scanned or image-based. Connect to the internet for smart extraction, or upload a text-based PDF/DOCX/TXT.`
            );
          }

          // Fall back seamlessly to server-side AI extraction when online
          usedAi = true;
          setProcessingState((prev) => ({
            ...prev,
            method: 'ai',
            stageLabel: `Smart extracting ${file.name} (${i + 1}/${files.length})`,
          }));

          const hasLocalText = localText.trim().length >= 25;
          const requestBody = hasLocalText
            ? {
                fileName: file.name,
                mimeType: 'text/plain',
                rawText: localText.trim(),
              }
            : {
                fileName: file.name,
                mimeType: inferMimeType(file),
                base64Data: await readFileAsBase64(file),
              };
          const controller = new AbortController();
          const timeoutId = window.setTimeout(() => controller.abort(), 90000);

          let response: Response;
          try {
            response = await fetch('/api/extract', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(requestBody),
              signal: controller.signal,
            });
          } finally {
            window.clearTimeout(timeoutId);
          }

          const payload = (await response.json().catch(() => ({}))) as {
            sourceDocumentId?: string;
            extractedText?: string;
            questions?: Question[];
            warnings?: string[];
            error?: string;
          };

          if (!response.ok || !payload.questions) {
            if (localText.trim()) {
              combinedTextParts.push(localText.trim());
              combinedWarnings.push(
                `Smart extraction was unavailable, so offline text from "${file.name}" was kept.`
              );
              continue;
            }
            throw new Error(
              payload.error || `Could not extract questions from "${file.name}".`
            );
          }

          if (hasLocalText) {
            combinedTextParts.push(localText.trim());
          } else if (payload.extractedText?.trim()) {
            combinedTextParts.push(payload.extractedText.trim());
          } else if (localText.trim()) {
            combinedTextParts.push(localText.trim());
          }
          combinedQuestions.push(...payload.questions);
          if (payload.warnings) {
            combinedWarnings.push(...payload.warnings);
          }
        } else {
          // Images require server-side vision OCR
          if (!navigator.onLine) {
            throw new Error(
              `Image extraction for "${file.name}" needs an internet connection. Text PDFs, DOCX, TXT, CSV, and pasted notes work offline.`
            );
          }
          usedAi = true;
          setProcessingState((prev) => ({
            ...prev,
            method: 'ai',
            stageLabel: `Reading image ${file.name} (${i + 1}/${files.length})`,
          }));

          const base64Data = await readFileAsBase64(file);
          const mimeType = inferMimeType(file);
          const controller = new AbortController();
          const timeoutId = window.setTimeout(() => controller.abort(), 90000);

          let response: Response;
          try {
            response = await fetch('/api/extract', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fileName: file.name,
                mimeType,
                base64Data,
              }),
              signal: controller.signal,
            });
          } finally {
            window.clearTimeout(timeoutId);
          }

          const payload = (await response.json().catch(() => ({}))) as {
            sourceDocumentId?: string;
            extractedText?: string;
            questions?: Question[];
            warnings?: string[];
            error?: string;
          };

          if (!response.ok || !payload.questions) {
            throw new Error(
              payload.error || `Could not extract questions from "${file.name}".`
            );
          }

          if (payload.extractedText?.trim()) {
            combinedTextParts.push(payload.extractedText.trim());
          }
          combinedQuestions.push(...payload.questions);
          if (payload.warnings) {
            combinedWarnings.push(...payload.warnings);
          }
        }
      }

      const finalQuestions = markDuplicateQuestions(combinedQuestions);
      const totalSize = files.reduce((acc, f) => acc + f.size, 0);
      const doc: SourceDocument = {
        id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fileName: displayName,
        fileType: inferMimeType(files[0]),
        fileSize: totalSize,
        processingStatus: 'ready',
        extractedQuestionCount: finalQuestions.length,
        extractedText: combinedTextParts.join('\n\n---\n\n') || undefined,
        extractionMethod: usedAi ? 'ai' : 'local',
        createdAt: new Date().toISOString(),
      };

      setDocuments((prev) => [doc, ...prev]);
      setActiveDoc(doc);
      setDraftQuestions(finalQuestions);
      setExtractionWarnings(combinedWarnings);
      setConfiguringExamId(null);
      setScreen('preview');
    } catch (err: unknown) {
      const message =
        err instanceof DOMException && err.name === 'AbortError'
          ? 'Conversion timed out. Try a smaller PDF or split it into fewer pages.'
          : err instanceof Error
            ? err.message
            : 'Extraction failed. Please try another file.';
      setProcessingState((prev) => ({
        ...prev,
        progress: 100,
        error: message,
      }));
    }
  }, []);

  const handleLoadSample = () => {
    const { document, questions } = buildSamplePack();
    setDocuments((prev) => [document, ...prev.filter((d) => d.id !== document.id)]);
    setActiveDoc(document);
    setDraftQuestions(questions);
    setExtractionWarnings([]);
    setConfiguringExamId(null);
    setScreen('preview');
  };

  const handleSaveEditedQuestion = (saved: Question) => {
    setDraftQuestions((prev) => {
      const exists = prev.some((q) => q.id === saved.id);
      const updated = exists
        ? prev.map((q) => (q.id === saved.id ? saved : q))
        : [...prev, { ...saved, questionNumber: prev.length + 1 }];
      return markDuplicateQuestions(updated);
    });
    setEditingQuestion(undefined);
  };

  const handleDeleteDraftQuestion = (questionId: string) => {
    setDraftQuestions((prev) =>
      markDuplicateQuestions(prev.filter((q) => q.id !== questionId))
    );
  };

  const handleVerifyDraftQuestion = (questionId: string) => {
    setDraftQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId && q.correctOptionIds.length > 0 && q.options.length >= 2
          ? { ...q, verificationStatus: 'verified', reviewReason: undefined }
          : q
      )
    );
  };

  const handleRemoveDuplicates = () => {
    setDraftQuestions((prev) =>
      markDuplicateQuestions(prev.filter((q) => !q.duplicateOfId))
    );
  };

  const handleStartConfiguredExam = (config: ExamConfig, eligibleQuestions: Question[]) => {
    const newExam: Exam = {
      id: `exam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: config.title,
      sourceDocumentId: activeDoc?.id,
      questions: eligibleQuestions,
      totalQuestions: config.questionCount,
      positiveMarks: config.positiveMarks,
      negativeMarks: config.negativeMarks,
      questionOrder: config.questionOrder,
      optionOrder: config.optionOrder,
      examMode: config.examMode,
      answerVisibility: config.answerVisibility,
      durationSeconds: config.durationSeconds,
      createdAt: new Date().toISOString(),
    };

    const newAttempt = createExamAttempt(newExam, eligibleQuestions);
    setExams((prev) => [newExam, ...prev]);
    setAttempts((prev) => [newAttempt, ...prev]);
    setActiveExamId(newExam.id);
    setActiveAttemptId(newAttempt.id);
    setSelectedOptionIds([]);
    setScreen('exam');
  };

  const handleResumeAttempt = (attemptId: string) => {
    const attempt = attempts.find((a) => a.id === attemptId);
    if (!attempt) return;
    setActiveExamId(attempt.examId);
    setActiveAttemptId(attempt.id);
    const currentAnswer = attempt.answers[attempt.currentIndex];
    setSelectedOptionIds(
      currentAnswer && !currentAnswer.isSubmitted ? currentAnswer.selectedOptionIds : []
    );
    setScreen('exam');
  };

  const handleDiscardAttempt = (attemptId: string) => {
    setAttempts((prev) => prev.filter((a) => a.id !== attemptId));
    if (activeAttemptId === attemptId) {
      setActiveAttemptId(null);
    }
  };

  const handleQuickRetake = (examId: string) => {
    const exam = exams.find((e) => e.id === examId);
    if (!exam) return;
    const newAttempt = createExamAttempt(exam, exam.questions);
    setAttempts((prev) => [newAttempt, ...prev]);
    setActiveExamId(exam.id);
    setActiveAttemptId(newAttempt.id);
    setSelectedOptionIds([]);
    setScreen('exam');
  };

  const handleRetryIncorrect = () => {
    if (!activeAttempt || !activeAttempt.result || !activeExam) return;
    const missedIds = activeAttempt.result.evaluations
      .filter((ev) => ev.status !== 'correct')
      .map((ev) => ev.questionId);
    if (missedIds.length === 0) return;

    const newAttempt = createExamAttempt(activeExam, activeExam.questions, {
      questionIdsOverride: missedIds,
    });
    setAttempts((prev) => [newAttempt, ...prev]);
    setActiveAttemptId(newAttempt.id);
    setSelectedOptionIds([]);
    setScreen('exam');
  };

  const handleOpenExamConfig = (examId: string) => {
    const exam = exams.find((e) => e.id === examId);
    if (!exam) return;
    setConfiguringExamId(exam.id);
    setDraftQuestions(exam.questions);
    setActiveDoc(
      documents.find((d) => d.id === exam.sourceDocumentId) ?? {
        id: 'doc_existing',
        fileName: exam.title,
        fileType: 'text/plain',
        fileSize: 0,
        processingStatus: 'ready',
        extractedQuestionCount: exam.questions.length,
        extractionMethod: 'local',
        createdAt: exam.createdAt,
      }
    );
    setScreen('configure');
  };

  const handleViewAttemptResult = (attemptId: string) => {
    const attempt = attempts.find((a) => a.id === attemptId);
    if (!attempt) return;
    setActiveExamId(attempt.examId);
    setActiveAttemptId(attempt.id);
    setChallengeSyncState(
      attempt.challengeCode
        ? attempt.challengeSubmitted
          ? 'saved'
          : 'idle'
        : 'idle'
    );
    setScreen('results');
  };

  const handleStartChallenge = (
    room: ChallengeRoom,
    displayName: string,
    resolvedQuestions: Question[]
  ) => {
    const questions = resolvedQuestions.length > 0 ? resolvedQuestions : room.questions;
    const challengeExam: Exam = {
      id: `challenge_exam_${room.challengeId}`,
      title: room.title,
      questions,
      totalQuestions: questions.length,
      positiveMarks: room.positiveMarks,
      negativeMarks: room.negativeMarks,
      questionOrder: room.questionOrder,
      optionOrder: room.optionOrder,
      examMode: 'exam',
      answerVisibility: 'end_only',
      durationSeconds: room.durationSeconds > 0 ? room.durationSeconds : undefined,
      createdAt: new Date().toISOString(),
    };

    const newAttempt: ExamAttempt = {
      ...createExamAttempt(challengeExam, questions),
      challengeCode: room.challengeId,
      challengeDisplayName: displayName,
      challengeSubmitted: false,
    };

    setExams((prev) => [
      challengeExam,
      ...prev.filter((e) => e.id !== challengeExam.id),
    ]);
    setAttempts((prev) => [newAttempt, ...prev]);
    const hydratedRoom = { ...room, questions };
    setActiveChallengeRoom(hydratedRoom);
    activeChallengeRoomRef.current = hydratedRoom;
    setActiveChallengeCode(room.challengeId);
    setActiveExamId(challengeExam.id);
    setActiveAttemptId(newAttempt.id);
    setChallengeSyncState('idle');
    setSelectedOptionIds([]);
    setScreen('exam');
  };

  const handlePracticeLocallyFromRoom = (
    room: ChallengeRoom,
    resolvedQuestions: Question[]
  ) => {
    const questions = resolvedQuestions.length > 0 ? resolvedQuestions : room.questions;
    const localExam: Exam = {
      id: `practice_challenge_${room.challengeId}`,
      title: room.title,
      questions,
      totalQuestions: questions.length,
      positiveMarks: room.positiveMarks,
      negativeMarks: room.negativeMarks,
      questionOrder: room.questionOrder,
      optionOrder: room.optionOrder,
      examMode: 'practice',
      answerVisibility: 'after_submission',
      durationSeconds: room.durationSeconds > 0 ? room.durationSeconds : undefined,
      createdAt: new Date().toISOString(),
    };
    const newAttempt = createExamAttempt(localExam, questions);
    setExams((prev) => [localExam, ...prev.filter((e) => e.id !== localExam.id)]);
    setAttempts((prev) => [newAttempt, ...prev]);
    setActiveExamId(localExam.id);
    setActiveAttemptId(newAttempt.id);
    setChallengeSyncState('idle');
    setSelectedOptionIds([]);
    setScreen('exam');
  };

  const handleReviewChallengeAttempt = (challengeCode: string) => {
    const match = [...attempts]
      .filter((a) => a.challengeCode === challengeCode && a.status === 'completed')
      .sort((a, b) =>
        (b.submittedAt ?? b.startedAt).localeCompare(a.submittedAt ?? a.startedAt)
      )[0];
    if (!match) return;
    setActiveExamId(match.examId);
    setActiveAttemptId(match.id);
    setScreen('review');
  };

  const handleChallengeFromExam = (exam: Exam) => {
    void handleCreateChallenge({
      title: exam.title,
      questions: exam.questions,
      questionCount: Math.min(exam.totalQuestions, exam.questions.length),
      positiveMarks: exam.positiveMarks,
      negativeMarks: exam.negativeMarks,
      durationSeconds: exam.durationSeconds,
      questionOrder: exam.questionOrder,
      optionOrder: exam.optionOrder,
    });
  };

  const handleChallengeFromSample = () => {
    const { document, questions } = buildSamplePack();
    void handleCreateChallenge({
      title: deriveTitleFromFileName(document.fileName),
      questions,
      questionCount: questions.length,
      positiveMarks: 1,
      negativeMarks: 0,
      questionOrder: 'original',
      optionOrder: 'original',
    });
  };

  const handleChallengeFromResults = () => {
    if (!activeAttempt || !activeExam) return;
    void handleCreateChallenge({
      title: activeAttempt.examTitle,
      questions: activeExam.questions,
      questionCount: Math.min(
        activeAttempt.configSnapshot.totalQuestions,
        activeExam.questions.length
      ),
      positiveMarks: activeAttempt.configSnapshot.positiveMarks,
      negativeMarks: activeAttempt.configSnapshot.negativeMarks,
      durationSeconds: activeAttempt.configSnapshot.durationSeconds,
      questionOrder: activeExam.questionOrder,
      optionOrder: activeExam.optionOrder,
    });
  };

  const handleChallengeFromHistory = (examId: string) => {
    const exam = exams.find((e) => e.id === examId);
    if (!exam) {
      setChallengeActionError('Could not find the saved questions for that exam.');
      return;
    }
    handleChallengeFromExam(exam);
  };

  // Current question data sanitized for active exam display (no answers/explanations exposed)
  const currentExamData = useMemo(() => {
    if (!activeAttempt || !activeExam) return null;
    const questionId = activeAttempt.questionIds[activeAttempt.currentIndex];
    const fullQuestion = activeExam.questions.find((q) => q.id === questionId);
    if (!fullQuestion) return null;

    const orderIds =
      activeAttempt.optionOrderMap[fullQuestion.id] ??
      fullQuestion.options.map((o) => o.id);
    const orderedOptions = orderIds
      .map((id) => fullQuestion.options.find((o) => o.id === id))
      .filter((o): o is { id: string; text: string } => Boolean(o));

    // Explicitly strip correctOptionIds and explanation before passing to ExamScreen
    const sanitizedQuestion: Question = {
      id: fullQuestion.id,
      questionNumber: fullQuestion.questionNumber,
      questionText: fullQuestion.questionText,
      options: fullQuestion.options,
      correctOptionIds: [],
      questionType: fullQuestion.questionType,
      confidence: fullQuestion.confidence,
      verificationStatus: fullQuestion.verificationStatus,
    };

    return { question: sanitizedQuestion, orderedOptions };
  }, [activeAttempt, activeExam]);

  const handleToggleExamOption = (optionId: string) => {
    if (!currentExamData) return;
    if (currentExamData.question.questionType === 'multiple') {
      setSelectedOptionIds((prev) =>
        prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId]
      );
    } else {
      setSelectedOptionIds([optionId]);
    }
  };

  const handleSubmitCurrentAnswer = () => {
    if (!activeAttempt || !currentExamData || selectedOptionIds.length === 0) return;

    const qId = currentExamData.question.id;
    const isLast = activeAttempt.currentIndex >= activeAttempt.questionIds.length - 1;
    const nowIso = new Date().toISOString();

    setAttempts((prev) =>
      prev.map((a) => {
        if (a.id !== activeAttempt.id) return a;
        const nextAnswers = a.answers.map((ans) =>
          ans.questionId === qId
            ? {
                ...ans,
                selectedOptionIds: [...selectedOptionIds],
                isSubmitted: true,
                submittedAt: nowIso,
              }
            : ans
        );
        return {
          ...a,
          answers: nextAnswers,
          currentIndex: isLast ? a.currentIndex : a.currentIndex + 1,
        };
      })
    );

    setSelectedOptionIds([]);
    if (isLast) {
      setScreen('confirm_submit');
    }
  };

  const handleExitExam = () => {
    if (activeAttempt && selectedOptionIds.length > 0 && currentExamData) {
      const qId = currentExamData.question.id;
      setAttempts((prev) =>
        prev.map((a) =>
          a.id === activeAttempt.id
            ? {
                ...a,
                answers: a.answers.map((ans) =>
                  ans.questionId === qId && !ans.isSubmitted
                    ? { ...ans, selectedOptionIds: [...selectedOptionIds] }
                    : ans
                ),
              }
            : a
        )
      );
    }
    setScreen('home');
  };

  const activeExamQuestionsMap = useMemo(() => {
    const map = new Map<string, Question>();
    if (activeExam) {
      for (const q of activeExam.questions) {
        map.set(q.id, q);
      }
    }
    return map;
  }, [activeExam]);

  const hideTopBar = screen === 'exam' || screen === 'confirm_submit';

  return (
    <div className="flex min-h-[100dvh] flex-col bg-white text-slate-900 dark:bg-[#0B0B0F] dark:text-zinc-100">
      {!hideTopBar && (
        <TopBar
          screen={screen}
          historyCount={attempts.length}
          theme={theme}
          snowEnabled={snowEnabled}
          onToggleSnow={handleToggleSnow}
          onNavigate={handleNavigateTopBar}
          onToggleTheme={handleToggleTheme}
          onOpenTutorial={handleOpenTutorial}
        />
      )}

      {screen === 'home' && (
        <HomeScreen
          exams={exams}
          attempts={attempts}
          interruptedAttempt={interruptedAttempt}
          pasteModalOpen={pasteModalOpen}
          isOnline={isOnline}
          onOpenPaste={() => setPasteModalOpen(true)}
          onClosePaste={() => setPasteModalOpen(false)}
          onFileSelected={(files) => {
            void runFileExtraction(files);
          }}
          onPasteSubmit={(text, title, useAi) => {
            void runPasteExtraction(text, title, useAi);
          }}
          onLoadSample={handleLoadSample}
          onResumeAttempt={handleResumeAttempt}
          onDiscardAttempt={handleDiscardAttempt}
          onQuickRetake={handleQuickRetake}
          onViewHistory={() => setScreen('history')}
          uploadError={uploadError}
          onClearUploadError={() => setUploadError(null)}
          heroTitleHidden={showSplash}
        />
      )}

      {screen === 'processing' && (
        <ProcessingScreen
          state={processingState}
          canFallbackOffline={Boolean(
            lastUploadRef.current?.paste && lastUploadRef.current.paste.useAi
          )}
          onRetry={() => {
            const last = lastUploadRef.current;
            if (last?.paste) {
              void runPasteExtraction(last.paste.text, last.paste.title, last.paste.useAi);
            } else if (last?.files) {
              void runFileExtraction(last.files);
            }
          }}
          onFallbackOffline={() => {
            const paste = lastUploadRef.current?.paste;
            if (paste) {
              void runPasteExtraction(paste.text, paste.title, false);
            }
          }}
          onBackHome={() => setScreen('home')}
        />
      )}

      {screen === 'preview' && (
        <ExtractionPreviewScreen
          sourceDoc={activeDoc}
          questions={draftQuestions}
          warnings={extractionWarnings}
          onEditQuestion={(q) => setEditingQuestion(q)}
          onAddQuestion={() => setEditingQuestion(null)}
          onDeleteQuestion={handleDeleteDraftQuestion}
          onVerifyQuestion={handleVerifyDraftQuestion}
          onRemoveDuplicates={handleRemoveDuplicates}
          onContinue={() => setScreen('configure')}
          onBackHome={() => setScreen('home')}
        />
      )}

      {screen === 'configure' && (
        <ExamConfigScreen
          defaultTitle={
            configuringExam?.title ??
            (activeDoc ? deriveTitleFromFileName(activeDoc.fileName) : 'Practice Exam')
          }
          questions={draftQuestions}
          initialConfig={
            configuringExam
              ? {
                  title: configuringExam.title,
                  questionCount: configuringExam.totalQuestions,
                  positiveMarks: configuringExam.positiveMarks,
                  negativeMarks: configuringExam.negativeMarks,
                  questionOrder: configuringExam.questionOrder,
                  optionOrder: configuringExam.optionOrder,
                  examMode: configuringExam.examMode,
                  answerVisibility: configuringExam.answerVisibility,
                  durationSeconds: configuringExam.durationSeconds,
                }
              : undefined
          }
          creatingChallenge={creatingChallenge}
          onStartExam={handleStartConfiguredExam}
          onCreateChallenge={(config, eligibleQuestions) => {
            void handleCreateChallenge({
              title: config.title,
              questions: eligibleQuestions,
              questionCount: config.questionCount,
              positiveMarks: config.positiveMarks,
              negativeMarks: config.negativeMarks,
              durationSeconds: config.durationSeconds,
              questionOrder: config.questionOrder,
              optionOrder: config.optionOrder,
            });
          }}
          onBack={() => setScreen(configuringExam ? 'home' : 'preview')}
          backLabel={configuringExam ? 'Back to home' : 'Back to questions'}
        />
      )}

      {screen === 'exam' && activeAttempt && currentExamData && (
        <ExamScreen
          attempt={activeAttempt}
          question={currentExamData.question}
          orderedOptions={currentExamData.orderedOptions}
          selectedOptionIds={selectedOptionIds}
          remainingSeconds={activeAttempt.remainingSeconds}
          onToggleOption={handleToggleExamOption}
          onClearSelection={() => setSelectedOptionIds([])}
          onSubmitAnswer={handleSubmitCurrentAnswer}
          onPrevQuestion={() => {
            if (activeAttempt.currentIndex > 0) {
              const prevIdx = activeAttempt.currentIndex - 1;
              const prevQId = activeAttempt.questionIds[prevIdx];
              const existingAns = activeAttempt.answers.find((a) => a.questionId === prevQId);
              setSelectedOptionIds(existingAns?.selectedOptionIds ?? []);
              setAttempts((prev) =>
                prev.map((a) => (a.id === activeAttempt.id ? { ...a, currentIndex: prevIdx } : a))
              );
            }
          }}
          onNextQuestion={() => {
            if (activeAttempt.currentIndex < activeAttempt.questionIds.length - 1) {
              const nextIdx = activeAttempt.currentIndex + 1;
              const nextQId = activeAttempt.questionIds[nextIdx];
              const existingAns = activeAttempt.answers.find((a) => a.questionId === nextQId);
              setSelectedOptionIds(existingAns?.selectedOptionIds ?? []);
              setAttempts((prev) =>
                prev.map((a) => (a.id === activeAttempt.id ? { ...a, currentIndex: nextIdx } : a))
              );
            }
          }}
          onExitExam={handleExitExam}
        />
      )}

      {screen === 'confirm_submit' && activeAttempt && (
        <ConfirmSubmitScreen
          attempt={activeAttempt}
          onConfirmSubmit={() => finalizeAttempt(activeAttempt.id)}
          onReturnToExam={() => setScreen('exam')}
        />
      )}

      {screen === 'results' && activeAttempt && activeAttempt.result && (
        <ResultsScreen
          attempt={activeAttempt}
          questionsById={activeExamQuestionsMap}
          theme={theme}
          defaultParticipantName={user?.displayName || undefined}
          creatingChallenge={creatingChallenge}
          challengeSyncState={challengeSyncState}
          onReviewAnswers={() => setScreen('review')}
          onRetakeExam={() => handleQuickRetake(activeAttempt.examId)}
          onRetryIncorrect={handleRetryIncorrect}
          onChallengeFriends={handleChallengeFromResults}
          onViewLeaderboard={handleOpenChallengeRoom}
          onReturnHome={() => handleNavigateTopBar('home')}
        />
      )}

      {screen === 'review' && activeAttempt && (
        <AnswerReviewScreen
          attempt={activeAttempt}
          questionsById={activeExamQuestionsMap}
          onBackToResults={() => setScreen('results')}
          onRetakeExam={() => handleQuickRetake(activeAttempt.examId)}
        />
      )}

      {screen === 'history' && (
        <HistoryScreen
          attempts={attempts}
          onViewResult={handleViewAttemptResult}
          onResumeAttempt={handleResumeAttempt}
          onRetakeExam={handleQuickRetake}
          onChallengeExam={handleChallengeFromHistory}
          onOpenChallengeRoom={handleOpenChallengeRoom}
          onDeleteAttempt={handleDiscardAttempt}
          onGoHome={() => handleNavigateTopBar('home')}
        />
      )}

      {screen === 'challenge' && (
        <ChallengeHubScreen
          user={user}
          authReady={authReady}
          isOnline={isOnline}
          exams={exams}
          creatingChallenge={creatingChallenge}
          onJoinCode={handleOpenChallengeRoom}
          onCreateChallenge={handleCreateChallenge}
          onGoUpload={() => handleNavigateTopBar('home')}
        />
      )}

      {screen === 'challenge_room' && activeChallengeCode && (
        <ChallengeRoomScreen
          challengeCode={activeChallengeCode}
          user={user}
          authReady={authReady}
          isOnline={isOnline}
          hasLocalReviewForCode={attempts.some(
            (a) => a.challengeCode === activeChallengeCode && a.status === 'completed'
          )}
          onStartChallenge={handleStartChallenge}
          onReviewMyAttempt={handleReviewChallengeAttempt}
          onPracticeLocally={handlePracticeLocallyFromRoom}
          onBack={() => handleNavigateTopBar('challenge')}
        />
      )}

      {!hideTopBar && (
        <footer className="relative mt-auto overflow-hidden pt-8 sm:pt-9">
          <svg
            viewBox="0 0 1440 160"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-full w-full"
          >
            <path
              d="M0,18 L680,108 L1440,26 L1440,160 L0,160 Z"
              className="fill-[#7C3AED]/85 dark:fill-[#6D28D9]/70"
            />
            <path
              d="M0,74 L760,34 L1440,98 L1440,160 L0,160 Z"
              className="fill-[#6D28D9] dark:fill-[#4C1D95]"
            />
          </svg>
          <div className="relative z-10 mx-auto flex max-w-5xl flex-col items-center justify-center gap-1.5 px-4 pb-4 pt-2 text-center text-white">
            <div className="flex items-center gap-3 text-xs font-bold tracking-wide text-white/95">
              <span aria-hidden="true" className="h-px w-8 bg-white/45" />
              <span>MCQ Arena</span>
              <span aria-hidden="true" className="h-px w-8 bg-white/45" />
            </div>
            <div className="flex flex-col items-center justify-center gap-1.5 text-[11px] text-white/85 sm:flex-row sm:gap-3">
              <span>
                Developed by <strong className="font-bold text-white">Sahaj</strong>
              </span>
              <span aria-hidden="true" className="hidden text-white/40 sm:inline">
                ·
              </span>
              <a
                href="https://github.com/sahajcse"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-white transition-colors hover:text-[#EDE9FE]"
              >
                <Github className="h-3.5 w-3.5" aria-hidden="true" />
                github.com/sahajcse
              </a>
              <PWAInstallButton />
            </div>
          </div>
        </footer>
      )}

      {editingQuestion !== undefined && (
        <QuestionEditorModal
          question={editingQuestion}
          onSave={handleSaveEditedQuestion}
          onClose={() => setEditingQuestion(undefined)}
        />
      )}

      {tutorialOpen && !showSplash && <TutorialModal onClose={handleCloseTutorial} />}

      {shareModalRoom && (
        <ShareChallengeModal
          room={shareModalRoom}
          onOpenRoom={(code) => {
            setShareModalRoom(null);
            handleOpenChallengeRoom(code);
          }}
          onClose={() => setShareModalRoom(null)}
        />
      )}

      {challengeActionError && (
        <div
          role="alert"
          className="fixed right-4 bottom-4 left-4 z-50 mx-auto flex max-w-md items-start gap-2.5 rounded-xl border border-blue-200 bg-white px-4 py-3 text-xs font-medium text-slate-800 shadow-lg dark:border-blue-900/60 dark:bg-[#14141A] dark:text-zinc-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
          <span className="flex-1 leading-relaxed">{challengeActionError}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setChallengeActionError(null)}
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-zinc-800"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <SnowEffect active={snowEnabled && !hideTopBar && !tutorialOpen && !showSplash} theme={theme} />

      {showSplash && <SplashLoader onFinish={() => setShowSplash(false)} />}
    </div>
  );
}
