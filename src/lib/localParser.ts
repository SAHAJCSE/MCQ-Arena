import type { Question, QuestionOption, QuestionType } from '../types';
import { markDuplicateQuestions } from './examEngine';

const OPTION_LINE_RE = /^\s*(?:\(?([A-Fa-f1-6])[\).:\-\]]|\b([A-Fa-f1-6])\s+[-–—])\s+(.+)$/;
const QUESTION_START_RE = /^\s*(?:Q(?:uestion)?\.?\s*)?(\d{1,4})[\).:\-\]]\s+(.+)$/i;
const INLINE_ANSWER_RE =
  /^\s*(?:correct\s+)?(?:ans(?:wer)?|key|sol(?:ution)?)\s*[:=\-–—]\s*(.+)$/i;
const EXPLANATION_RE = /^\s*(?:exp(?:lanation)?|rationale|note|reason)\s*[:=\-–—]\s*(.+)$/i;
const ANSWER_KEY_HEADER_RE = /^\s*(?:answer\s*key|answers|key\s*sheet|solutions)\s*:?\s*$/i;
const KEY_PAIR_RE = /(?:Q\.?\s*)?(\d{1,4})\s*[\).:\-–—\s]\s*([A-Fa-f1-6](?:\s*,\s*[A-Fa-f1-6])*|True|False)\b/gi;

function labelToOptionIndex(label: string): number {
  const clean = label.trim().toUpperCase();
  if (/^[A-F]$/.test(clean)) return clean.charCodeAt(0) - 65;
  if (/^[1-6]$/.test(clean)) return Number(clean) - 1;
  return -1;
}

function resolveCorrectIdsFromToken(
  rawToken: string,
  options: QuestionOption[]
): { ids: string[]; matched: boolean } {
  const cleaned = rawToken
    .replace(/^\(|\)$/g, '')
    .replace(/\s*\(.*?\)\s*/g, '')
    .trim();

  if (!cleaned || options.length === 0) {
    return { ids: [], matched: false };
  }

  // Handle True/False text answers directly
  const lower = cleaned.toLowerCase();
  if (lower === 'true' || lower === 'false') {
    const tfMatch = options.find((opt) => opt.text.trim().toLowerCase() === lower);
    if (tfMatch) return { ids: [tfMatch.id], matched: true };
  }

  // Handle multiple letters e.g. "A, C" or "A and C"
  const parts = cleaned
    .split(/\s*(?:,|\/|\band\b|\&)\s*/i)
    .map((p) => p.replace(/^\(?([A-Fa-f1-6])[\).:\]]?$/, '$1').trim())
    .filter(Boolean);

  if (parts.length > 0 && parts.every((p) => /^[A-Fa-f1-6]$/.test(p))) {
    const matchedIds: string[] = [];
    for (const part of parts) {
      const idx = labelToOptionIndex(part);
      if (idx >= 0 && idx < options.length) {
        matchedIds.push(options[idx].id);
      } else {
        return { ids: [], matched: false };
      }
    }
    if (matchedIds.length > 0) {
      return { ids: [...new Set(matchedIds)], matched: true };
    }
  }

  // Handle leading label followed by option text, e.g. "B) A column that uniquely identifies each row"
  const leadLabel = cleaned.match(/^\(?([A-Fa-f1-6])[\).:\-\]]\s+/);
  if (leadLabel) {
    const idx = labelToOptionIndex(leadLabel[1]);
    if (idx >= 0 && idx < options.length) {
      return { ids: [options[idx].id], matched: true };
    }
  }

  // Handle exact text match against option text
  const textMatch = options.find((opt) => opt.text.trim().toLowerCase() === lower);
  if (textMatch) {
    return { ids: [textMatch.id], matched: true };
  }

  return { ids: [], matched: false };
}

function makeOptionId(qIndex: number, oIndex: number): string {
  return `opt_${qIndex}_${oIndex}`;
}

export function parseCsvMcqs(rawCsv: string, sourceDocumentId?: string): Question[] {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const splitRow = (line: string): string[] => {
    const cols: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cols.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    return cols;
  };

  const firstRow = splitRow(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstRow.some((c) => c.includes('question')) &&
    firstRow.some((c) => c.includes('option') || c.includes('answer') || c.startsWith('a'));

  const dataRows = hasHeader ? lines.slice(1) : lines;
  const parsed: Question[] = [];

  dataRows.forEach((line, idx) => {
    const cols = splitRow(line);
    if (cols.length < 3) return;
    const questionText = cols[0];
    if (!questionText) return;

    // Supports: question, optA, optB, optC, optD, answer, explanation?
    const hasFourOpts = cols.length >= 6;
    const rawOpts = hasFourOpts ? cols.slice(1, 5) : cols.slice(1, Math.min(cols.length - 1, 5));
    const answerCell = hasFourOpts ? cols[5] : cols[cols.length - 1];
    const explanation = cols.length >= 7 ? cols[6] : undefined;

    const options: QuestionOption[] = rawOpts
      .filter((o) => o.trim().length > 0)
      .map((text, oIdx) => ({
        id: makeOptionId(idx + 1, oIdx),
        text: text.trim(),
      }));

    if (options.length < 2) return;

    const { ids, matched } = resolveCorrectIdsFromToken(answerCell ?? '', options);
    const questionType: QuestionType = ids.length > 1 ? 'multiple' : 'single';

    parsed.push({
      id: `q_csv_${Date.now()}_${idx + 1}`,
      questionNumber: idx + 1,
      questionText,
      options,
      correctOptionIds: ids,
      explanation: explanation || undefined,
      questionType,
      sourceDocumentId,
      confidence: matched ? 0.92 : 0.45,
      verificationStatus: matched ? 'verified' : 'needs_review',
      reviewReason: matched
        ? undefined
        : 'Answer column could not be mapped confidently to an option.',
    });
  });

  return markDuplicateQuestions(parsed);
}

export function parseStructuredTextMcqs(
  rawText: string,
  sourceDocumentId?: string
): Question[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  // Break inline multi-option rows (e.g., "A) foo   B) bar   C) baz   D) qux") into separate lines
  const expanded = normalized
    .split('\n')
    .flatMap((line) => {
      if (/\s{2,}(?:\(?[B-Fb-f][\).:]\s)/.test(line)) {
        return line.split(/(?=\s{2,}\(?[B-Fb-f][\).:]\s)/).map((part) => part.trim());
      }
      return [line];
    });

  const lines = expanded;
  let bodyLines = lines;
  const answerKeyMap = new Map<number, string>();

  // Detect separate answer key section at the end of the text
  const keyHeaderIndex = lines.findIndex((line) => ANSWER_KEY_HEADER_RE.test(line));
  if (keyHeaderIndex >= 0) {
    bodyLines = lines.slice(0, keyHeaderIndex);
    const keyBlock = lines.slice(keyHeaderIndex + 1).join('\n');
    let match: RegExpExecArray | null;
    KEY_PAIR_RE.lastIndex = 0;
    while ((match = KEY_PAIR_RE.exec(keyBlock)) !== null) {
      const qNum = Number(match[1]);
      if (Number.isFinite(qNum)) {
        answerKeyMap.set(qNum, match[2].trim());
      }
    }
  }

  interface DraftQuestion {
    number?: number;
    textLines: string[];
    options: QuestionOption[];
    rawAnswer?: string;
    explanationLines: string[];
    hadInlineMarker?: string;
  }

  const drafts: DraftQuestion[] = [];
  let current: DraftQuestion | null = null;
  let lastOptionIdx = -1;

  const flush = () => {
    if (!current) return;
    const text = current.textLines.join(' ').trim();
    if (text) {
      drafts.push(current);
    }
    current = null;
    lastOptionIdx = -1;
  };

  for (const rawLine of bodyLines) {
    const line = rawLine.trim();
    if (!line) continue;

    // 1. Check inline answer line
    const ansMatch = line.match(INLINE_ANSWER_RE);
    if (ansMatch && current) {
      current.rawAnswer = ansMatch[1].trim();
      lastOptionIdx = -1;
      continue;
    }

    // 2. Check explanation line
    const expMatch = line.match(EXPLANATION_RE);
    if (expMatch && current) {
      current.explanationLines.push(expMatch[1].trim());
      lastOptionIdx = -1;
      continue;
    }

    // 3. Check question start line
    const qMatch = line.match(QUESTION_START_RE);
    if (qMatch) {
      // Avoid confusing numeric options "1. foo" inside an active question with no options yet
      const numVal = Number(qMatch[1]);
      const looksLikeNumericOption =
        current !== null &&
        current.options.length > 0 &&
        current.options.length < 4 &&
        numVal === current.options.length + 1 &&
        !line.includes('?');

      if (!looksLikeNumericOption) {
        flush();
        current = {
          number: numVal,
          textLines: [qMatch[2].trim()],
          options: [],
          explanationLines: [],
        };
        continue;
      }
    }

    // 4. Check option line
    const optMatch = line.match(OPTION_LINE_RE);
    if (optMatch && current) {
      let optText = optMatch[3].trim();
      // Check for trailing explicit marker like "(correct)" or "[correct]"
      const explicitMarker = optText.match(/\s*[\(\[]correct(?:\s+answer)?[\)\]]\s*$/i);
      const label = (optMatch[1] || optMatch[2] || '').toUpperCase();
      if (explicitMarker) {
        optText = optText.replace(explicitMarker[0], '').trim();
        current.hadInlineMarker = label;
      }
      current.options.push({
        id: makeOptionId(drafts.length + 1, current.options.length),
        text: optText,
      });
      lastOptionIdx = current.options.length - 1;
      continue;
    }

    // 5. Fallback: if we have an active question and line looks like True / False
    if (current && /^(true|false)$/i.test(line) && current.options.length < 2) {
      current.options.push({
        id: makeOptionId(drafts.length + 1, current.options.length),
        text: line.charAt(0).toUpperCase() + line.slice(1).toLowerCase(),
      });
      lastOptionIdx = current.options.length - 1;
      continue;
    }

    // 6. Continuation line
    if (current) {
      if (current.explanationLines.length > 0) {
        current.explanationLines.push(line);
      } else if (lastOptionIdx >= 0 && current.options[lastOptionIdx]) {
        current.options[lastOptionIdx].text = `${current.options[lastOptionIdx].text} ${line}`;
      } else {
        current.textLines.push(line);
      }
    }
  }
  flush();

  const baseId = Date.now();
  const questions: Question[] = drafts.map((draft, idx) => {
    const qNumber = draft.number ?? idx + 1;
    const isBoolean =
      draft.options.length === 2 &&
      draft.options.every((o) => /^(true|false)$/i.test(o.text.trim()));

    const candidateAnswer =
      draft.rawAnswer ?? draft.hadInlineMarker ?? answerKeyMap.get(qNumber);

    let correctOptionIds: string[] = [];
    let matched = false;
    let reviewReason: string | undefined;

    if (draft.options.length < 2) {
      reviewReason = 'Fewer than 2 options detected. Add options before scoring.';
    } else if (!candidateAnswer) {
      reviewReason = 'No answer detected. Select the correct option manually.';
    } else {
      const resolved = resolveCorrectIdsFromToken(candidateAnswer, draft.options);
      correctOptionIds = resolved.ids;
      matched = resolved.matched;
      if (!matched) {
        reviewReason = `Could not map detected answer "${candidateAnswer}" to an option.`;
      }
    }

    const questionType: QuestionType = isBoolean
      ? 'boolean'
      : correctOptionIds.length > 1
        ? 'multiple'
        : 'single';

    const confidence = matched && draft.options.length >= 2 ? 0.94 : draft.options.length >= 2 ? 0.52 : 0.35;

    return {
      id: `q_${baseId}_${idx + 1}_${Math.random().toString(36).slice(2, 5)}`,
      questionNumber: qNumber,
      questionText: draft.textLines.join(' ').trim(),
      options: draft.options,
      correctOptionIds,
      explanation: draft.explanationLines.join(' ').trim() || undefined,
      questionType,
      sourceDocumentId,
      confidence,
      verificationStatus: matched && draft.options.length >= 2 ? 'verified' : 'needs_review',
      reviewReason,
    };
  });

  return markDuplicateQuestions(questions);
}
