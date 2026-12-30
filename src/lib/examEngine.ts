import type {
  AttemptAnswer,
  AttemptResult,
  Exam,
  ExamAttempt,
  ExamConfig,
  Question,
  QuestionEvaluation,
} from '../types';

export function roundScore(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatScore(value: number): string {
  const rounded = roundScore(value);
  if (Number.isInteger(rounded)) {
    return String(rounded);
  }
  return rounded.toFixed(2).replace(/\.?0+$/, '');
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function areSameOptionSets(selected: string[], correct: string[]): boolean {
  const normSelected = [...new Set(selected)].sort();
  const normCorrect = [...new Set(correct)].sort();
  if (normSelected.length === 0 || normCorrect.length === 0) return false;
  if (normSelected.length !== normCorrect.length) return false;
  return normSelected.every((id, index) => id === normCorrect[index]);
}

export function evaluateAttempt(
  questions: Question[],
  answers: AttemptAnswer[],
  positiveMarks: number,
  negativeMarks: number
): AttemptResult {
  const answerMap = new Map(answers.map((a) => [a.questionId, a]));

  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;

  const evaluations: QuestionEvaluation[] = questions.map((question) => {
    const ans = answerMap.get(question.id);
    const selected = ans ? [...new Set(ans.selectedOptionIds)] : [];
    const hasSelection = selected.length > 0 && Boolean(ans?.isSubmitted);

    if (!hasSelection) {
      unattemptedCount += 1;
      return {
        questionId: question.id,
        status: 'unattempted',
        selectedOptionIds: [],
        correctOptionIds: question.correctOptionIds,
        marksAwarded: 0,
      };
    }

    if (areSameOptionSets(selected, question.correctOptionIds)) {
      correctCount += 1;
      return {
        questionId: question.id,
        status: 'correct',
        selectedOptionIds: selected,
        correctOptionIds: question.correctOptionIds,
        marksAwarded: roundScore(positiveMarks),
      };
    }

    incorrectCount += 1;
    return {
      questionId: question.id,
      status: 'incorrect',
      selectedOptionIds: selected,
      correctOptionIds: question.correctOptionIds,
      marksAwarded: roundScore(-Math.abs(negativeMarks)),
    };
  });

  const totalQuestions = questions.length;
  const attemptedCount = correctCount + incorrectCount;
  const totalMarks = roundScore(totalQuestions * positiveMarks);
  const rawObtained = correctCount * positiveMarks - incorrectCount * Math.abs(negativeMarks);
  const obtainedMarks = roundScore(rawObtained);

  const percentage =
    totalMarks > 0 ? roundScore((Math.max(0, obtainedMarks) / totalMarks) * 100) : 0;
  const accuracy =
    attemptedCount > 0 ? roundScore((correctCount / attemptedCount) * 100) : 0;

  return {
    totalQuestions,
    attemptedCount,
    correctCount,
    incorrectCount,
    unattemptedCount,
    totalMarks,
    obtainedMarks,
    percentage,
    accuracy,
    evaluations,
  };
}

export function validateExamConfig(
  config: ExamConfig,
  availableCount: number
): string | null {
  if (!config.title.trim()) {
    return 'Enter an exam title before starting.';
  }
  if (availableCount <= 0) {
    return 'At least one question with a selected correct answer is required.';
  }
  if (
    !Number.isInteger(config.questionCount) ||
    config.questionCount < 1 ||
    config.questionCount > availableCount
  ) {
    return `Choose a question count between 1 and ${availableCount}.`;
  }
  if (!Number.isFinite(config.positiveMarks) || config.positiveMarks <= 0) {
    return 'Marks per question must be greater than 0.';
  }
  if (!Number.isFinite(config.negativeMarks) || config.negativeMarks < 0) {
    return 'Negative marking must be 0 or greater.';
  }
  if (
    config.durationSeconds !== undefined &&
    (!Number.isFinite(config.durationSeconds) || config.durationSeconds < 30)
  ) {
    return 'Optional exam duration must be at least 30 seconds.';
  }
  return null;
}

export function getEligibleQuestions(
  questions: Question[],
  includeUnverified: boolean
): Question[] {
  return questions.filter((q) => {
    if (!q.questionText.trim()) return false;
    if (q.options.length < 2) return false;
    if (q.correctOptionIds.length === 0) return false;
    if (includeUnverified) return true;
    return q.verificationStatus === 'verified';
  });
}

export function createExamAttempt(
  exam: Exam,
  questionPool: Question[],
  options?: {
    questionIdsOverride?: string[];
    rng?: () => number;
    now?: Date;
  }
): ExamAttempt {
  const rng = options?.rng ?? Math.random;
  const now = options?.now ?? new Date();

  let selectedQuestions: Question[];
  if (options?.questionIdsOverride && options.questionIdsOverride.length > 0) {
    const idSet = new Set(options.questionIdsOverride);
    selectedQuestions = questionPool.filter((q) => idSet.has(q.id));
  } else {
    const ordered =
      exam.questionOrder === 'shuffled' ? shuffleArray(questionPool, rng) : [...questionPool];
    selectedQuestions = ordered.slice(0, Math.min(exam.totalQuestions, ordered.length));
  }

  const questionIds = selectedQuestions.map((q) => q.id);
  const optionOrderMap: Record<string, string[]> = {};
  for (const question of selectedQuestions) {
    const ids = question.options.map((o) => o.id);
    optionOrderMap[question.id] =
      exam.optionOrder === 'shuffled' ? shuffleArray(ids, rng) : ids;
  }

  const answers: AttemptAnswer[] = questionIds.map((questionId) => ({
    questionId,
    selectedOptionIds: [],
    isSubmitted: false,
  }));

  return {
    id: `att_${now.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
    examId: exam.id,
    examTitle: exam.title,
    configSnapshot: {
      positiveMarks: exam.positiveMarks,
      negativeMarks: exam.negativeMarks,
      totalQuestions: questionIds.length,
      examMode: exam.examMode,
      durationSeconds: exam.durationSeconds,
    },
    questionIds,
    optionOrderMap,
    answers,
    currentIndex: 0,
    startedAt: now.toISOString(),
    remainingSeconds: exam.durationSeconds,
    status: 'in_progress',
  };
}

export function normalizeQuestionText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function markDuplicateQuestions(questions: Question[]): Question[] {
  const seen = new Map<string, string>();
  return questions.map((q) => {
    const key = normalizeQuestionText(q.questionText);
    if (!key || key.length < 8) {
      return { ...q, duplicateOfId: undefined };
    }
    const existingId = seen.get(key);
    if (existingId) {
      return {
        ...q,
        duplicateOfId: existingId,
        verificationStatus:
          q.verificationStatus === 'verified' ? 'needs_review' : q.verificationStatus,
        reviewReason: q.reviewReason ?? 'Possible duplicate question detected.',
      };
    }
    seen.set(key, q.id);
    return { ...q, duplicateOfId: undefined };
  });
}
