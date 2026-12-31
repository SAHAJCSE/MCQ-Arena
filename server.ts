import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';
import mammoth from 'mammoth';
import { z } from 'zod';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ExtractRequestSchema = z.object({
  fileName: z.string().min(1).max(240),
  mimeType: z.string().max(120).optional().default(''),
  base64Data: z.string().optional(),
  rawText: z.string().optional(),
});

const ExtractedQuestionSchema = z.object({
  questionNumber: z.number().int().positive().optional(),
  questionText: z.string().min(1),
  options: z.array(z.string().min(1)).max(8),
  correctOptionIndexes: z.array(z.number().int().min(0).max(7)).default([]),
  explanation: z.string().optional(),
  questionType: z.enum(['single', 'multiple', 'boolean']).default('single'),
  sourcePage: z.number().int().positive().optional(),
  confidence: z.number().min(0).max(1).default(0.6),
  answerCertain: z.boolean().default(false),
  reviewNote: z.string().optional(),
});

const ExtractionResponseSchema = z.object({
  extractedText: z.string().optional().default(''),
  questions: z.array(ExtractedQuestionSchema),
  warnings: z.array(z.string()).default([]),
});

const ALLOWED_BINARY_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const MAX_BASE64_LENGTH = 22 * 1024 * 1024; // ~16MB raw binary

function resolveMimeType(fileName: string, rawMime: string): string {
  const clean = rawMime.toLowerCase().trim();
  if (clean && clean !== 'application/octet-stream') {
    if (clean === 'image/jpg') return 'image/jpeg';
    return clean;
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.csv')) return 'text/csv';
  if (lower.endsWith('.txt')) return 'text/plain';
  return clean || 'application/octet-stream';
}

const EXTRACTION_SYSTEM_INSTRUCTION = `You are a fast, high-precision academic PDF-to-text and MCQ extraction engine.
Your job is to convert the uploaded document, image, or text into readable plain text ("extractedText") and extract all multiple-choice questions, options, correct answers, and explanations.

STRICT RULES:
1. Place the readable plain text of the document (preserving numbering, options, and answer keys) into "extractedText".
2. Never invent missing questions or fabricate missing options.
3. Never guess or hallucinate a correct answer if it is NOT explicitly indicated in the source (inline answer, marked indicator, answer key section, table, or explanation).
4. If a question has no explicit answer in the source, return "correctOptionIndexes": [] and "answerCertain": false and explain briefly in "reviewNote".
5. Preserve the original question wording and original option order.
6. Keep code snippets and mathematical notation intact.
7. Match separate answer keys strictly by question number and never shift mappings.
8. Detect True/False questions using options ["True", "False"] and questionType "boolean".
9. For multiple-select questions with more than one marked answer, set questionType "multiple" and include all 0-based indexes in "correctOptionIndexes".
10. Set "confidence" between 0 and 1 honestly.
11. Skip any completely blank white pages or solid black pages without transcribing them.
12. If zero MCQs are detected, return an empty "questions" array, keep the readable text in "extractedText" when requested, and explain in "warnings".`;

const JSON_SCHEMA = {
  type: 'object',
  properties: {
    extractedText: { type: 'string' },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          questionNumber: { type: 'integer' },
          questionText: { type: 'string' },
          options: {
            type: 'array',
            items: { type: 'string' },
          },
          correctOptionIndexes: {
            type: 'array',
            items: { type: 'integer' },
          },
          explanation: { type: 'string' },
          questionType: {
            type: 'string',
            enum: ['single', 'multiple', 'boolean'],
          },
          sourcePage: { type: 'integer' },
          confidence: { type: 'number' },
          answerCertain: { type: 'boolean' },
          reviewNote: { type: 'string' },
        },
        required: [
          'questionText',
          'options',
          'correctOptionIndexes',
          'questionType',
          'confidence',
          'answerCertain',
        ],
      },
    },
    warnings: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['extractedText', 'questions', 'warnings'],
};

const QUESTIONS_ONLY_SCHEMA = {
  type: 'object',
  properties: {
    questions: JSON_SCHEMA.properties.questions,
    warnings: JSON_SCHEMA.properties.warnings,
  },
  required: ['questions', 'warnings'],
};

function sanitizeExtractedQuestions(
  raw: z.infer<typeof ExtractionResponseSchema>,
  sourceDocumentId: string
) {
  const baseId = Date.now();
  return raw.questions.map((q, idx) => {
    const options = q.options.map((text, oIdx) => ({
      id: `opt_${baseId}_${idx}_${oIdx}`,
      text: text.trim(),
    }));

    const validIndexes = [...new Set(q.correctOptionIndexes)].filter(
      (i) => i >= 0 && i < options.length
    );

    const correctOptionIds = q.answerCertain ? validIndexes.map((i) => options[i].id) : [];

    let reviewReason = q.reviewNote?.trim() || undefined;
    let verificationStatus: 'verified' | 'needs_review' = 'verified';

    if (options.length < 2) {
      verificationStatus = 'needs_review';
      reviewReason = reviewReason ?? 'Fewer than 2 options extracted. Add options before scoring.';
    } else if (!q.answerCertain || correctOptionIds.length === 0) {
      verificationStatus = 'needs_review';
      reviewReason =
        reviewReason ?? 'No certain answer key was detected. Select the correct option manually.';
    } else if (q.confidence < 0.72) {
      verificationStatus = 'needs_review';
      reviewReason = reviewReason ?? 'Low extraction confidence. Double-check wording and answer.';
    }

    const questionType =
      q.questionType === 'boolean' ||
      (options.length === 2 &&
        options.every((o) => /^(true|false)$/i.test(o.text.trim())))
        ? 'boolean'
        : correctOptionIds.length > 1 || q.questionType === 'multiple'
          ? 'multiple'
          : 'single';

    return {
      id: `q_ai_${baseId}_${idx + 1}_${Math.random().toString(36).slice(2, 5)}`,
      questionNumber: q.questionNumber ?? idx + 1,
      questionText: q.questionText.trim(),
      options,
      correctOptionIds,
      explanation: q.explanation?.trim() || undefined,
      questionType,
      sourceDocumentId,
      sourcePage: q.sourcePage,
      confidence: Math.max(0, Math.min(1, q.confidence)),
      verificationStatus,
      reviewReason,
    };
  });
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/extract', async (req, res) => {
    const parsedBody = ExtractRequestSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: 'Invalid upload request. Please select a PDF, DOCX, TXT, CSV, or image file.',
      });
      return;
    }

    const { fileName, mimeType, base64Data, rawText } = parsedBody.data;
    const normalizedMime = resolveMimeType(fileName, mimeType);

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Extraction service is unavailable right now. For TXT, CSV, or pasted text, use Offline Parser.',
      });
      return;
    }

    if (base64Data && base64Data.length > MAX_BASE64_LENGTH) {
      res.status(413).json({
        error: 'File is too large. Please keep uploads under 15 MB or split the PDF.',
      });
      return;
    }

    if (fileName.toLowerCase().endsWith('.doc') && !fileName.toLowerCase().endsWith('.docx')) {
      res.status(415).json({
        error: 'Legacy .doc files are not supported. Save the file as .docx or .pdf and upload again.',
      });
      return;
    }

    try {
      let textContent = rawText?.trim() ?? '';
      let contentBlock:
        | { type: 'document'; mime_type: string; data: string }
        | { type: 'image'; mime_type: string; data: string }
        | null = null;

      if (base64Data && base64Data.length > 0) {
        const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, '');

        if (normalizedMime === 'text/plain' || normalizedMime === 'text/csv') {
          textContent = Buffer.from(cleanBase64, 'base64').toString('utf-8').trim();
        } else if (
          normalizedMime ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ) {
          const buffer = Buffer.from(cleanBase64, 'base64');
          const result = await mammoth.extractRawText({ buffer });
          textContent = result.value.trim();
          if (!textContent) {
            res.status(422).json({
              error: 'No readable text was found inside this Word document.',
            });
            return;
          }
        } else if (normalizedMime === 'application/pdf') {
          contentBlock = {
            type: 'document',
            mime_type: 'application/pdf',
            data: cleanBase64,
          };
        } else if (ALLOWED_BINARY_MIME.has(normalizedMime)) {
          contentBlock = {
            type: 'image',
            mime_type: normalizedMime,
            data: cleanBase64,
          };
        } else {
          res.status(415).json({
            error: `Unsupported file type (${normalizedMime}). Upload PDF, DOCX, TXT, CSV, or JPG/PNG/WEBP.`,
          });
          return;
        }
      }

      if (!contentBlock && !textContent) {
        res.status(400).json({
          error: 'The uploaded document appears empty. Add content and try again.',
        });
        return;
      }

      const inputParts: Array<
        | { type: 'text'; text: string }
        | { type: 'document'; mime_type: string; data: string }
        | { type: 'image'; mime_type: string; data: string }
      > = [];

      const usingTextOnly = !contentBlock && Boolean(textContent);

      if (contentBlock) {
        inputParts.push(contentBlock);
        inputParts.push({
          type: 'text',
          text: `Convert "${fileName}" to plain text in "extractedText" (skip blank white or solid black pages) and extract all multiple-choice questions and their explicitly marked answers. Do not invent missing answers.`,
        });
      } else {
        inputParts.push({
          type: 'text',
          text: `Extract all multiple-choice questions and their explicitly marked answers from "${fileName}". Do not invent missing answers or repeat the full raw text.\n\n---\n${textContent.slice(0, 120000)}\n---`,
        });
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputParts,
        system_instruction: EXTRACTION_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: usingTextOnly ? QUESTIONS_ONLY_SCHEMA : JSON_SCHEMA,
        },
        store: false,
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({
          error: 'The extraction service returned an empty response. Please try again.',
        });
        return;
      }

      let decodedJson: unknown;
      try {
        decodedJson = JSON.parse(rawOutput);
      } catch {
        res.status(502).json({
          error: 'Could not read structured output from the extraction service. Please retry.',
        });
        return;
      }

      const validated = ExtractionResponseSchema.safeParse(decodedJson);
      if (!validated.success) {
        res.status(502).json({
          error: 'Extracted data failed validation. Please retry with a clearer file.',
        });
        return;
      }

      const sourceDocumentId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const questions = sanitizeExtractedQuestions(validated.data, sourceDocumentId);

      res.json({
        sourceDocumentId,
        extractedText: validated.data.extractedText || textContent,
        questions,
        warnings: validated.data.warnings,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unexpected server error during extraction.';
      if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
        res.status(401).json({
          error: 'Extraction service key is invalid or unavailable. Check Secrets configuration.',
        });
        return;
      }
      if (/RESOURCE_EXHAUSTED|429/i.test(message)) {
        res.status(429).json({
          error: 'Extraction rate limit reached. Wait a moment or use Offline Parser for text.',
        });
        return;
      }
      if (/password|encrypted/i.test(message)) {
        res.status(422).json({
          error: 'This file appears password-protected. Remove protection and try again.',
        });
        return;
      }
      console.error('[extract] error:', message);
      res.status(500).json({
        error: 'Could not process this document. Check that the file is readable and try again.',
      });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MCQ Arena server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
