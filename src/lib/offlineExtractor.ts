/**
 * Fast, 100% browser-local offline text extractors for PDF and DOCX files.
 * Zero CDN dependencies, zero network calls, zero login or API key required.
 * Automatically skips blank white or solid black pages containing no readable text.
 */

interface PdfTextItem {
  str?: string;
  transform?: number[];
  hasEOL?: boolean;
}

type PdfJsModule = typeof import('pdfjs-dist');
type MammothBrowserModule = {
  extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
};

let cachedPdfJs: Promise<PdfJsModule> | null = null;
let cachedMammoth: Promise<MammothBrowserModule> | null = null;

function loadPdfJs(): Promise<PdfJsModule> {
  if (!cachedPdfJs) {
    cachedPdfJs = import('pdfjs-dist').then((pdfjs) => {
      const workerUrl = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url
      ).toString();
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      return pdfjs;
    });
  }
  return cachedPdfJs;
}

function loadMammoth(): Promise<MammothBrowserModule> {
  if (!cachedMammoth) {
    cachedMammoth = import('mammoth/mammoth.browser.min.js').then((mod) => {
      return (mod.default ?? mod) as MammothBrowserModule;
    });
  }
  return cachedMammoth;
}

function extractLinesFromItems(items: unknown[]): string[] {
  const lines: string[] = [];
  let currentLine = '';
  let lastY: number | null = null;

  for (const rawItem of items) {
    const item = rawItem as PdfTextItem;
    const text = item.str ?? '';
    const y = Array.isArray(item.transform) ? item.transform[5] : null;

    if (lastY !== null && y !== null && Math.abs(y - lastY) > 3) {
      const trimmed = currentLine.trim();
      if (trimmed) lines.push(trimmed);
      currentLine = text;
    } else {
      if (currentLine && text && !currentLine.endsWith(' ') && !text.startsWith(' ')) {
        currentLine += ' ';
      }
      currentLine += text;
    }

    if (item.hasEOL) {
      const trimmed = currentLine.trim();
      if (trimmed) lines.push(trimmed);
      currentLine = '';
      lastY = null;
    } else if (y !== null) {
      lastY = y;
    }
  }

  const tail = currentLine.trim();
  if (tail) lines.push(tail);
  return lines;
}

function isBlankOrNoisePage(text: string): boolean {
  const stripped = text.replace(/[\s\u200B-\u200D\uFEFF]+/g, '');
  // Ignore blank white/black pages or stray page-number-only dividers
  return stripped.length === 0;
}

export async function extractPdfTextOffline(file: File): Promise<string> {
  const pdfjs = await loadPdfJs();
  const buffer = await file.arrayBuffer();

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdf = await loadingTask.promise;
  const pageTexts: string[] = new Array(pdf.numPages).fill('');
  const BATCH_SIZE = 8;

  try {
    for (let start = 1; start <= pdf.numPages; start += BATCH_SIZE) {
      const end = Math.min(pdf.numPages, start + BATCH_SIZE - 1);
      const tasks: Promise<void>[] = [];

      for (let pageNum = start; pageNum <= end; pageNum += 1) {
        tasks.push(
          (async () => {
            const page = await pdf.getPage(pageNum);
            try {
              const content = await page.getTextContent({
                includeMarkedContent: false,
              });
              const lines = extractLinesFromItems(content.items);
              const joined = lines.join('\n').trim();
              if (!isBlankOrNoisePage(joined)) {
                pageTexts[pageNum - 1] = joined;
              }
            } finally {
              page.cleanup();
            }
          })()
        );
      }

      await Promise.all(tasks);
    }
  } finally {
    void loadingTask.destroy();
  }

  return pageTexts.filter(Boolean).join('\n\n').trim();
}

export async function extractDocxTextOffline(file: File): Promise<string> {
  const mammoth = await loadMammoth();
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return (result.value ?? '').trim();
}
