import type { ExamAttempt, Question } from '../types';
import { formatDuration, formatScore } from './examEngine';

export interface QuestionBreakdownRow {
  number: number;
  status: 'correct' | 'incorrect' | 'unattempted';
  statusLabel: string;
  marksLabel: string;
  questionText: string;
  selectedText: string;
  correctText: string;
}

export interface ExportSummaryData {
  examTitle: string;
  participantName: string;
  completedDateLabel: string;
  examModeLabel: string;
  challengeCode?: string;
  obtainedMarks: number;
  totalMarks: number;
  scoreLabel: string;
  percentage: number;
  percentageLabel: string;
  accuracy: number;
  accuracyLabel: string;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  correctRatio: number;
  incorrectRatio: number;
  unattemptedRatio: number;
  durationSeconds?: number;
  durationLabel?: string;
  markingSchemeLabel: string;
  performanceLabel: string;
  performanceTone: 'strong' | 'solid' | 'review';
  breakdownRows: QuestionBreakdownRow[];
}

export function sanitizeExportFilename(
  title: string,
  ext: 'pdf' | 'png',
  dateIso?: string
): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const base = slug || 'exam-result';
  const datePart = dateIso ? dateIso.slice(0, 10) : '';
  return datePart ? `mcq-arena-${base}-${datePart}.${ext}` : `mcq-arena-${base}.${ext}`;
}

export function getPerformanceVerdict(percentage: number): {
  label: string;
  tone: 'strong' | 'solid' | 'review';
} {
  if (percentage >= 80) return { label: 'Strong performance', tone: 'strong' };
  if (percentage >= 50) return { label: 'Solid progress', tone: 'solid' };
  return { label: 'Keep practicing', tone: 'review' };
}

export function computeElapsedSeconds(attempt: ExamAttempt): number | undefined {
  if (!attempt.startedAt || !attempt.submittedAt) return undefined;
  const startMs = Date.parse(attempt.startedAt);
  const endMs = Date.parse(attempt.submittedAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return undefined;
  }
  return Math.max(1, Math.round((endMs - startMs) / 1000));
}

function formatDateLabel(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return 'Recent attempt';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatOptionTexts(question: Question, optionIds: string[], orderIds?: string[]): string {
  if (optionIds.length === 0) return '—';
  const ordered = orderIds && orderIds.length > 0 ? orderIds : question.options.map((o) => o.id);
  const labels = optionIds
    .map((id) => {
      const opt = question.options.find((o) => o.id === id);
      if (!opt) return null;
      const idx = ordered.indexOf(id);
      const letter = idx >= 0 ? String.fromCharCode(65 + idx) : '';
      return letter ? `${letter}) ${opt.text}` : opt.text;
    })
    .filter((v): v is string => Boolean(v));
  return labels.length > 0 ? labels.join('; ') : '—';
}

export function buildQuestionBreakdownRows(
  attempt: ExamAttempt,
  questionsById?: Map<string, Question>
): QuestionBreakdownRow[] {
  const result = attempt.result;
  if (!result || !questionsById || questionsById.size === 0) return [];

  const rows: QuestionBreakdownRow[] = [];
  result.evaluations.forEach((evaluation, idx) => {
    const question = questionsById.get(evaluation.questionId);
    if (!question) return;
    const orderIds = attempt.optionOrderMap[question.id];
    const marksPrefix = evaluation.marksAwarded > 0 ? '+' : '';
    rows.push({
      number: idx + 1,
      status: evaluation.status,
      statusLabel:
        evaluation.status === 'correct'
          ? 'Correct'
          : evaluation.status === 'incorrect'
            ? 'Incorrect'
            : 'Skipped',
      marksLabel: `${marksPrefix}${formatScore(evaluation.marksAwarded)}`,
      questionText: question.questionText.replace(/\s+/g, ' ').trim(),
      selectedText:
        evaluation.status === 'unattempted'
          ? 'Not answered'
          : formatOptionTexts(question, evaluation.selectedOptionIds, orderIds),
      correctText: formatOptionTexts(question, evaluation.correctOptionIds, orderIds),
    });
  });

  return rows;
}

export function buildExportSummary(
  attempt: ExamAttempt,
  options?: {
    questionsById?: Map<string, Question>;
    participantName?: string;
  }
): ExportSummaryData {
  const result = attempt.result;
  if (!result) {
    throw new Error('Cannot export an incomplete attempt without results.');
  }

  const total = Math.max(1, result.totalQuestions);
  const verdict = getPerformanceVerdict(result.percentage);
  const elapsedSeconds = computeElapsedSeconds(attempt);
  const trimmedCustom = options?.participantName?.trim();
  const participantName =
    trimmedCustom || attempt.challengeDisplayName?.trim() || '';

  return {
    examTitle: attempt.examTitle.trim() || 'Practice Exam',
    participantName,
    completedDateLabel: formatDateLabel(attempt.submittedAt ?? attempt.startedAt),
    examModeLabel: attempt.challengeCode
      ? 'Challenge Mode'
      : attempt.configSnapshot.examMode === 'exam'
        ? 'Strict Exam'
        : 'Practice Mode',
    challengeCode: attempt.challengeCode,
    obtainedMarks: result.obtainedMarks,
    totalMarks: result.totalMarks,
    scoreLabel: `${formatScore(result.obtainedMarks)} / ${formatScore(result.totalMarks)}`,
    percentage: result.percentage,
    percentageLabel: `${formatScore(result.percentage)}%`,
    accuracy: result.accuracy,
    accuracyLabel: `${formatScore(result.accuracy)}%`,
    totalQuestions: result.totalQuestions,
    attemptedCount: result.attemptedCount,
    correctCount: result.correctCount,
    incorrectCount: result.incorrectCount,
    unattemptedCount: result.unattemptedCount,
    correctRatio: result.correctCount / total,
    incorrectRatio: result.incorrectCount / total,
    unattemptedRatio: result.unattemptedCount / total,
    durationSeconds: elapsedSeconds,
    durationLabel: elapsedSeconds !== undefined ? formatDuration(elapsedSeconds) : undefined,
    markingSchemeLabel: `+${formatScore(attempt.configSnapshot.positiveMarks)} correct · -${formatScore(
      attempt.configSnapshot.negativeMarks
    )} incorrect · 0 skipped`,
    performanceLabel: verdict.label,
    performanceTone: verdict.tone,
    breakdownRows: buildQuestionBreakdownRows(attempt, options?.questionsById),
  };
}
