import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areSameOptionSets,
  createExamAttempt,
  evaluateAttempt,
  formatDuration,
  formatScore,
  getEligibleQuestions,
  markDuplicateQuestions,
  validateExamConfig,
} from './examEngine';
import type { Exam, Question } from '../types';

const sampleQuestions: Question[] = [
  {
    id: 'q1',
    questionText: 'What is 2 + 2?',
    options: [
      { id: 'a', text: '3' },
      { id: 'b', text: '4' },
    ],
    correctOptionIds: ['b'],
    questionType: 'single',
    confidence: 1,
    verificationStatus: 'verified',
  },
  {
    id: 'q2',
    questionText: 'Select prime numbers.',
    options: [
      { id: 'a', text: '2' },
      { id: 'b', text: '3' },
      { id: 'c', text: '4' },
    ],
    correctOptionIds: ['a', 'b'],
    questionType: 'multiple',
    confidence: 0.95,
    verificationStatus: 'verified',
  },
  {
    id: 'q3',
    questionText: 'HTTP stands for?',
    options: [
      { id: 'a', text: 'HyperText Transfer Protocol' },
      { id: 'b', text: 'High Transfer Text Port' },
    ],
    correctOptionIds: ['a'],
    questionType: 'single',
    confidence: 0.9,
    verificationStatus: 'verified',
  },
  {
    id: 'q4',
    questionText: 'Flagged missing answer question',
    options: [
      { id: 'a', text: 'Yes' },
      { id: 'b', text: 'No' },
    ],
    correctOptionIds: [],
    questionType: 'boolean',
    confidence: 0.4,
    verificationStatus: 'needs_review',
  },
];

test('areSameOptionSets handles multiple-select order independently', () => {
  assert.equal(areSameOptionSets(['b', 'a'], ['a', 'b']), true);
  assert.equal(areSameOptionSets(['a'], ['a', 'b']), false);
  assert.equal(areSameOptionSets([], ['a']), false);
});

test('evaluateAttempt computes decimal marks, negative marking, and unattempted correctly', () => {
  const result = evaluateAttempt(
    sampleQuestions.slice(0, 3),
    [
      { questionId: 'q1', selectedOptionIds: ['b'], isSubmitted: true }, // correct (+2)
      { questionId: 'q2', selectedOptionIds: ['a', 'c'], isSubmitted: true }, // incorrect (-0.5)
      { questionId: 'q3', selectedOptionIds: ['a'], isSubmitted: false }, // unsubmitted -> unattempted (0)
    ],
    2,
    0.5
  );

  assert.equal(result.totalQuestions, 3);
  assert.equal(result.attemptedCount, 2);
  assert.equal(result.correctCount, 1);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.unattemptedCount, 1);
  assert.equal(result.totalMarks, 6);
  assert.equal(result.obtainedMarks, 1.5);
  assert.equal(result.percentage, 25);
  assert.equal(result.accuracy, 50);
});

test('evaluateAttempt handles multi-select exact match and negative total safely', () => {
  const result = evaluateAttempt(
    sampleQuestions.slice(0, 2),
    [
      { questionId: 'q1', selectedOptionIds: ['a'], isSubmitted: true }, // wrong (-1)
      { questionId: 'q2', selectedOptionIds: ['b', 'a'], isSubmitted: true }, // right (+4)
    ],
    4,
    1
  );

  assert.equal(result.obtainedMarks, 3);
  assert.equal(result.totalMarks, 8);
  assert.equal(result.percentage, 37.5);
  assert.equal(result.accuracy, 50);
});

test('validateExamConfig enforces bounds and positive marks', () => {
  const base = {
    title: 'DBMS Quiz',
    questionCount: 4,
    positiveMarks: 2,
    negativeMarks: 0.5,
    questionOrder: 'original' as const,
    optionOrder: 'original' as const,
    examMode: 'practice' as const,
    answerVisibility: 'after_submission' as const,
    includeUnverified: false,
  };

  assert.ok(validateExamConfig(base, 3));
  assert.equal(validateExamConfig({ ...base, questionCount: 3 }, 3), null);
  assert.ok(validateExamConfig({ ...base, questionCount: 2, positiveMarks: 0 }, 3));
  assert.ok(validateExamConfig({ ...base, questionCount: 2, negativeMarks: -1 }, 3));
  assert.ok(validateExamConfig({ ...base, questionCount: 2, title: '   ' }, 3));
});

test('getEligibleQuestions excludes unanswered and unverified questions by default', () => {
  const eligible = getEligibleQuestions(sampleQuestions, false);
  assert.equal(eligible.length, 3);
});

test('createExamAttempt preserves independent retake snapshots and supports deterministic shuffle', () => {
  const exam: Exam = {
    id: 'exam_1',
    title: 'Sample',
    questions: sampleQuestions.slice(0, 3),
    totalQuestions: 2,
    positiveMarks: 1,
    negativeMarks: 0,
    questionOrder: 'shuffled',
    optionOrder: 'shuffled',
    examMode: 'exam',
    answerVisibility: 'end_only',
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  const a1 = createExamAttempt(exam, exam.questions, { rng: () => 0.25 });
  const a2 = createExamAttempt(exam, exam.questions, { rng: () => 0.75 });
  assert.equal(a1.questionIds.length, 2);
  assert.equal(a2.questionIds.length, 2);
  assert.notEqual(a1.id, a2.id);
  assert.equal(a1.status, 'in_progress');
});

test('markDuplicateQuestions flags repeated question stems', () => {
  const duped = markDuplicateQuestions([
    { ...sampleQuestions[0], id: 'd1', questionText: 'What is a primary key in SQL?' },
    { ...sampleQuestions[0], id: 'd2', questionText: 'what is a primary key in sql' },
  ]);
  assert.equal(duped[0].duplicateOfId, undefined);
  assert.equal(duped[1].duplicateOfId, 'd1');
  assert.equal(duped[1].verificationStatus, 'needs_review');
});

test('formatScore and formatDuration display clean values', () => {
  assert.equal(formatScore(3), '3');
  assert.equal(formatScore(1.5), '1.5');
  assert.equal(formatScore(2.25), '2.25');
  assert.equal(formatDuration(125), '02:05');
  assert.equal(formatDuration(3665), '01:01:05');
});
