import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExamAttempt, Question } from '../types';
import {
  buildExportSummary,
  computeElapsedSeconds,
  getPerformanceVerdict,
  sanitizeExportFilename,
} from './exportMetrics';

const sampleQuestions: Question[] = [
  {
    id: 'q1',
    questionText: 'What is the time complexity of binary search?',
    options: [
      { id: 'a', text: 'O(n)' },
      { id: 'b', text: 'O(log n)' },
    ],
    correctOptionIds: ['b'],
    questionType: 'single',
    confidence: 1,
    verificationStatus: 'verified',
  },
  {
    id: 'q2',
    questionText: 'Which protocol is stateless?',
    options: [
      { id: 'a', text: 'HTTP' },
      { id: 'b', text: 'FTP' },
    ],
    correctOptionIds: ['a'],
    questionType: 'single',
    confidence: 1,
    verificationStatus: 'verified',
  },
  {
    id: 'q3',
    questionText: 'Which structure uses FIFO?',
    options: [
      { id: 'a', text: 'Stack' },
      { id: 'b', text: 'Queue' },
    ],
    correctOptionIds: ['b'],
    questionType: 'single',
    confidence: 1,
    verificationStatus: 'verified',
  },
];

const sampleAttempt: ExamAttempt = {
  id: 'att_1',
  examId: 'exam_1',
  examTitle: 'CS Fundamentals / Quiz #1!',
  configSnapshot: {
    positiveMarks: 2,
    negativeMarks: 0.5,
    totalQuestions: 3,
    examMode: 'exam',
  },
  questionIds: ['q1', 'q2', 'q3'],
  optionOrderMap: {
    q1: ['a', 'b'],
    q2: ['a', 'b'],
    q3: ['a', 'b'],
  },
  answers: [],
  currentIndex: 2,
  startedAt: '2026-12-31T10:00:00.000Z',
  submittedAt: '2026-12-31T10:02:15.000Z',
  status: 'completed',
  result: {
    totalQuestions: 3,
    attemptedCount: 2,
    correctCount: 1,
    incorrectCount: 1,
    unattemptedCount: 1,
    totalMarks: 6,
    obtainedMarks: 1.5,
    percentage: 25,
    accuracy: 50,
    evaluations: [
      {
        questionId: 'q1',
        status: 'correct',
        selectedOptionIds: ['b'],
        correctOptionIds: ['b'],
        marksAwarded: 2,
      },
      {
        questionId: 'q2',
        status: 'incorrect',
        selectedOptionIds: ['b'],
        correctOptionIds: ['a'],
        marksAwarded: -0.5,
      },
      {
        questionId: 'q3',
        status: 'unattempted',
        selectedOptionIds: [],
        correctOptionIds: ['b'],
        marksAwarded: 0,
      },
    ],
  },
};

test('sanitizeExportFilename creates clean slugged filenames', () => {
  assert.equal(
    sanitizeExportFilename('CS Fundamentals / Quiz #1!', 'pdf', '2026-12-31T10:02:15.000Z'),
    'mcq-arena-cs-fundamentals-quiz-1-2026-12-31.pdf'
  );
  assert.equal(
    sanitizeExportFilename('   !!!   ', 'png'),
    'mcq-arena-exam-result.png'
  );
});

test('getPerformanceVerdict maps percentage thresholds accurately', () => {
  assert.equal(getPerformanceVerdict(85).tone, 'strong');
  assert.equal(getPerformanceVerdict(80).tone, 'strong');
  assert.equal(getPerformanceVerdict(62).tone, 'solid');
  assert.equal(getPerformanceVerdict(49.9).tone, 'review');
});

test('computeElapsedSeconds computes duration between start and submit timestamps', () => {
  assert.equal(computeElapsedSeconds(sampleAttempt), 135);
  assert.equal(
    computeElapsedSeconds({ ...sampleAttempt, submittedAt: undefined }),
    undefined
  );
});

test('buildExportSummary computes metrics, ratios, and breakdown rows cleanly', () => {
  const qMap = new Map(sampleQuestions.map((q) => [q.id, q]));
  const summary = buildExportSummary(sampleAttempt, {
    questionsById: qMap,
    participantName: '  Alex Rivera  ',
  });

  assert.equal(summary.participantName, 'Alex Rivera');
  assert.equal(summary.scoreLabel, '1.5 / 6');
  assert.equal(summary.percentageLabel, '25%');
  assert.equal(summary.accuracyLabel, '50%');
  assert.equal(summary.durationLabel, '02:15');
  assert.equal(summary.examModeLabel, 'Strict Exam');
  assert.equal(summary.performanceTone, 'review');
  assert.equal(summary.markingSchemeLabel, '+2 correct · -0.5 incorrect · 0 skipped');
  assert.ok(Math.abs(summary.correctRatio - 1 / 3) < 1e-6);
  assert.equal(summary.breakdownRows.length, 3);
  assert.equal(summary.breakdownRows[0].marksLabel, '+2');
  assert.equal(summary.breakdownRows[0].selectedText, 'B) O(log n)');
  assert.equal(summary.breakdownRows[1].statusLabel, 'Incorrect');
  assert.equal(summary.breakdownRows[1].marksLabel, '-0.5');
  assert.equal(summary.breakdownRows[1].correctText, 'A) HTTP');
  assert.equal(summary.breakdownRows[2].selectedText, 'Not answered');
});

test('buildExportSummary throws if attempt has no result', () => {
  assert.throws(() =>
    buildExportSummary({ ...sampleAttempt, result: undefined, status: 'in_progress' })
  );
});
