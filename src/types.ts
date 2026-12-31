export type QuestionType = 'single' | 'multiple' | 'boolean';
export type VerificationStatus = 'verified' | 'needs_review' | 'unverified';
export type ExamMode = 'practice' | 'exam';
export type OrderMode = 'original' | 'shuffled';
export type AnswerVisibility = 'after_submission' | 'end_only';

export interface QuestionOption {
  id: string;
  text: string;
}

export interface Question {
  id: string;
  questionNumber?: number;
  questionText: string;
  options: QuestionOption[];
  correctOptionIds: string[];
  explanation?: string;
  questionType: QuestionType;
  sourceDocumentId?: string;
  sourcePage?: number;
  confidence: number; // 0 to 1
  verificationStatus: VerificationStatus;
  reviewReason?: string;
  duplicateOfId?: string;
}

export interface SourceDocument {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  processingStatus: 'ready' | 'processing' | 'failed';
  extractedQuestionCount: number;
  extractedText?: string;
  extractionMethod: 'local' | 'ai' | 'sample';
  createdAt: string;
  errorMessage?: string;
}

export interface ExamConfig {
  title: string;
  questionCount: number;
  positiveMarks: number;
  negativeMarks: number;
  questionOrder: OrderMode;
  optionOrder: OrderMode;
  examMode: ExamMode;
  answerVisibility: AnswerVisibility;
  durationSeconds?: number;
  includeUnverified: boolean;
}

export interface Exam {
  id: string;
  title: string;
  sourceDocumentId?: string;
  questions: Question[];
  totalQuestions: number;
  positiveMarks: number;
  negativeMarks: number;
  questionOrder: OrderMode;
  optionOrder: OrderMode;
  examMode: ExamMode;
  answerVisibility: AnswerVisibility;
  durationSeconds?: number;
  createdAt: string;
}

export interface AttemptAnswer {
  questionId: string;
  selectedOptionIds: string[];
  isSubmitted: boolean;
  submittedAt?: string;
}

export interface QuestionEvaluation {
  questionId: string;
  status: 'correct' | 'incorrect' | 'unattempted';
  selectedOptionIds: string[];
  correctOptionIds: string[];
  marksAwarded: number;
}

export interface AttemptResult {
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  accuracy: number;
  evaluations: QuestionEvaluation[];
}

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle: string;
  configSnapshot: {
    positiveMarks: number;
    negativeMarks: number;
    totalQuestions: number;
    examMode: ExamMode;
    durationSeconds?: number;
  };
  questionIds: string[];
  optionOrderMap: Record<string, string[]>;
  answers: AttemptAnswer[];
  currentIndex: number;
  startedAt: string;
  submittedAt?: string;
  remainingSeconds?: number;
  result?: AttemptResult;
  status: 'in_progress' | 'completed';
  challengeCode?: string;
  challengeDisplayName?: string;
  challengeSubmitted?: boolean;
}

export type AppScreen =
  | 'home'
  | 'processing'
  | 'preview'
  | 'configure'
  | 'exam'
  | 'confirm_submit'
  | 'results'
  | 'review'
  | 'history'
  | 'challenge'
  | 'challenge_room';

export interface ChallengeRoom {
  challengeId: string;
  title: string;
  creatorUid: string;
  creatorName: string;
  questionCount: number;
  positiveMarks: number;
  negativeMarks: number;
  durationSeconds: number;
  questionOrder: OrderMode;
  optionOrder: OrderMode;
  status: 'active' | 'closed';
  questions: Question[];
  entryCount?: number;
  hasSeparatePayload?: boolean;
  createdAtMs: number;
  expiresAtMs: number;
  closedAtMs?: number;
}

export interface ChallengeEntry {
  uid: string;
  challengeId: string;
  displayName: string;
  obtainedMarks: number;
  totalMarks: number;
  percentage: number;
  accuracy: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  timeTakenSeconds: number;
  submittedAtMs: number;
}

export interface ActiveExtractionState {
  fileName: string;
  fileType: string;
  progress: number;
  stageLabel: string;
  error?: string;
  method: 'local' | 'ai';
}
