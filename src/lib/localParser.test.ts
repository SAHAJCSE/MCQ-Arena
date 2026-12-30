import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsvMcqs, parseStructuredTextMcqs } from './localParser';

test('parseStructuredTextMcqs parses inline answers and explanations', () => {
  const text = `
1. Which key uniquely identifies a row?
A) Foreign key
B) Primary key
C) Super key
D) Check key
Answer: B
Explanation: Primary keys enforce uniqueness and NOT NULL.

2. Binary search requires a sorted array.
A) True
B) False
Answer: True
`;
  const qs = parseStructuredTextMcqs(text, 'doc_1');
  assert.equal(qs.length, 2);
  assert.equal(qs[0].verificationStatus, 'verified');
  assert.equal(qs[0].correctOptionIds.length, 1);
  assert.equal(qs[0].options.find((o) => o.id === qs[0].correctOptionIds[0])?.text, 'Primary key');
  assert.match(qs[0].explanation ?? '', /uniqueness/);
  assert.equal(qs[1].questionType, 'boolean');
  assert.equal(qs[1].options.find((o) => o.id === qs[1].correctOptionIds[0])?.text, 'True');
});

test('parseStructuredTextMcqs maps separate answer key section and flags missing answers', () => {
  const text = `
1. Capital of France?
A) Berlin
B) Paris
C) Madrid
D) Rome

2. Unanswered question here?
A) Option One
B) Option Two
C) Option Three
D) Option Four

Answer Key:
1. B
`;
  const qs = parseStructuredTextMcqs(text);
  assert.equal(qs.length, 2);
  assert.equal(qs[0].verificationStatus, 'verified');
  assert.equal(qs[0].options.find((o) => o.id === qs[0].correctOptionIds[0])?.text, 'Paris');
  assert.equal(qs[1].verificationStatus, 'needs_review');
  assert.equal(qs[1].correctOptionIds.length, 0);
});

test('parseStructuredTextMcqs supports multi-select answers', () => {
  const text = `
1. Which are HTTP methods?
A) GET
B) POST
C) HTML
D) JSON
Answer: A, B
`;
  const qs = parseStructuredTextMcqs(text);
  assert.equal(qs.length, 1);
  assert.equal(qs[0].questionType, 'multiple');
  assert.equal(qs[0].correctOptionIds.length, 2);
});

test('parseCsvMcqs parses standard CSV with headers and explanations', () => {
  const csv = [
    'Question,Option A,Option B,Option C,Option D,Answer,Explanation',
    '"What does SQL stand for?","Structured Query Language","Simple Queue List","Server Query Layer","None",A,"Standard database query language"',
  ].join('\n');

  const qs = parseCsvMcqs(csv);
  assert.equal(qs.length, 1);
  assert.equal(qs[0].verificationStatus, 'verified');
  assert.equal(qs[0].options.find((o) => o.id === qs[0].correctOptionIds[0])?.text, 'Structured Query Language');
  assert.equal(qs[0].explanation, 'Standard database query language');
});
