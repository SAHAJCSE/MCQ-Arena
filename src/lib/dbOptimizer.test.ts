import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkArray,
  compactLocalDocuments,
  compactQuestionsForStorage,
  createDebouncedSaver,
  hydrateQuestionsFromStorage,
  pruneLocalAttempts,
  Singleflight,
  TtlCache,
} from './dbOptimizer';
import {
  CHALLENGE_TTL_MS,
  formatTimeRemaining,
  getChallengeExpiresAtMs,
  isChallengeExpired,
} from './challengeUtils';
import type { ExamAttempt, Question, SourceDocument } from '../types';

test('TtlCache respects TTL expiry and LRU max size', () => {
  const cache = new TtlCache<string>(2, 1000);
  cache.set('a', 'alpha', 1000, 100);
  cache.set('b', 'beta', 1000, 100);
  assert.equal(cache.get('a', 500), 'alpha'); // refreshes 'a' as MRU
  cache.set('c', 'gamma', 1000, 500); // evicts 'b' (LRU)
  assert.equal(cache.get('b', 600), undefined);
  assert.equal(cache.get('a', 600), 'alpha');
  assert.equal(cache.get('c', 600), 'gamma');
  assert.equal(cache.get('a', 1200), undefined); // expired
  cache.set('x1', '1', 5000, 0);
  cache.set('x2', '2', 5000, 0);
  cache.invalidatePrefix('x');
  assert.equal(cache.size, 0);
});

test('Singleflight deduplicates concurrent calls and clears on settle', async () => {
  const sf = new Singleflight();
  let calls = 0;
  const work = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 15));
    return `res-${calls}`;
  };

  const [r1, r2, r3] = await Promise.all([
    sf.run('k', work),
    sf.run('k', work),
    sf.run('k', work),
  ]);
  assert.equal(calls, 1);
  assert.equal(r1, 'res-1');
  assert.equal(r2, 'res-1');
  assert.equal(r3, 'res-1');

  const r4 = await sf.run('k', work);
  assert.equal(calls, 2);
  assert.equal(r4, 'res-2');
});

test('createDebouncedSaver coalesces rapid updates and flushes immediately', async () => {
  const writes: number[][] = [];
  const saver = createDebouncedSaver<number[]>((v) => writes.push(v), 40);
  const sameRef = [1, 2];
  saver.schedule(sameRef);
  saver.schedule([1, 2, 3]);
  saver.schedule([1, 2, 3, 4]);
  assert.equal(writes.length, 0);

  saver.flush();
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0], [1, 2, 3, 4]);

  // Scheduling exact same reference should be a no-op
  saver.schedule(writes[0]);
  saver.flush();
  assert.equal(writes.length, 1);
});

test('chunkArray splits large writes safely under Firestore 500-op cap', () => {
  const items = Array.from({ length: 1000 }, (_, i) => i);
  const chunks = chunkArray(items, 450);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].length, 450);
  assert.equal(chunks[1].length, 450);
  assert.equal(chunks[2].length, 100);
});

test('compactQuestionsForStorage trims redundant fields and hydrates losslessly', () => {
  const original: Question[] = [
    {
      id: 'q1',
      questionNumber: 1,
      questionText: 'What is 2 + 2?',
      options: [
        { id: 'a', text: '3' },
        { id: 'b', text: '4' },
      ],
      correctOptionIds: ['b'],
      questionType: 'single',
      confidence: 1,
      verificationStatus: 'verified',
      explanation: 'Basic addition.',
    },
  ];

  const compact = compactQuestionsForStorage(original);
  assert.equal('confidence' in compact[0], false);
  assert.equal('verificationStatus' in compact[0], false);
  assert.equal(compact[0].explanation, 'Basic addition.');

  const hydrated = hydrateQuestionsFromStorage(compact);
  assert.equal(hydrated[0].confidence, 1);
  assert.equal(hydrated[0].verificationStatus, 'verified');
  assert.equal(hydrated[0].questionText, 'What is 2 + 2?');
  assert.deepEqual(hydrated[0].correctOptionIds, ['b']);
});

test('compactLocalDocuments and pruneLocalAttempts bound local storage safely', () => {
  const docs: SourceDocument[] = Array.from({ length: 5 }, (_, i) => ({
    id: `d${i}`,
    fileName: `doc-${i}.pdf`,
    fileType: 'application/pdf',
    fileSize: 1024,
    processingStatus: 'ready',
    extractedQuestionCount: 5,
    extractedText: 'large text body',
    extractionMethod: 'local',
    createdAt: new Date().toISOString(),
  }));

  const compacted = compactLocalDocuments(docs, 4, 2);
  assert.equal(compacted.length, 4);
  assert.equal(compacted[0].extractedText, 'large text body');
  assert.equal(compacted[1].extractedText, 'large text body');
  assert.equal(compacted[2].extractedText, undefined);
  assert.equal(compacted[3].extractedText, undefined);

  const makeAttempt = (id: string, status: ExamAttempt['status']): ExamAttempt => ({
    id,
    examId: 'e1',
    examTitle: 'Test',
    configSnapshot: { positiveMarks: 1, negativeMarks: 0, totalQuestions: 1, examMode: 'exam' },
    questionIds: ['q1'],
    optionOrderMap: {},
    answers: [],
    currentIndex: 0,
    startedAt: new Date().toISOString(),
    status,
  });

  const attempts = [
    makeAttempt('done-1', 'completed'),
    makeAttempt('active-1', 'in_progress'),
    makeAttempt('done-2', 'completed'),
    makeAttempt('done-3', 'completed'),
  ];
  const pruned = pruneLocalAttempts(attempts, 2);
  assert.equal(pruned.length, 2);
  assert.equal(pruned[0].id, 'active-1');
  assert.equal(pruned[1].id, 'done-1');
});

test('1-day challenge TTL helpers enforce 24-hour cap and format remaining time', () => {
  const created = 1_700_000_000_000;
  assert.equal(CHALLENGE_TTL_MS, 24 * 60 * 60 * 1000);
  // Explicit expiresAt beyond 24h is clamped down to 24h
  assert.equal(getChallengeExpiresAtMs(created, created + CHALLENGE_TTL_MS * 5), created + CHALLENGE_TTL_MS);
  // Missing expiresAt defaults to created + 24h
  const expires = getChallengeExpiresAtMs(created);
  assert.equal(expires, created + CHALLENGE_TTL_MS);
  assert.equal(isChallengeExpired(expires, created + CHALLENGE_TTL_MS - 1), false);
  assert.equal(isChallengeExpired(expires, created + CHALLENGE_TTL_MS), true);
  assert.equal(formatTimeRemaining(expires, created), '24h left');
  assert.equal(formatTimeRemaining(expires, expires - 90 * 60_000), '1h 30m left');
  assert.equal(formatTimeRemaining(expires, expires - 12 * 60_000), '12m left');
  assert.equal(formatTimeRemaining(expires, expires), 'Expired');
});
