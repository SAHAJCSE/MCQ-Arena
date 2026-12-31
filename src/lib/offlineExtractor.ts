/**
 * 100% browser-local offline text extractors for PDF and DOCX files.
 * Zero CDN dependencies, zero network calls, zero login or API key required.
 */

interface PdfTextItem {
  str?: string;
  transform?: number[];
  hasEOL?: boolean;
}

export async function extractPdfTextOffline(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  });

  const pdf = await loadingTask.promise;
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const lines: string[] = [];
    let currentLine = '';
    let lastY: number | null = null;

    for (const rawItem of content.items) {
      const item = rawItem as PdfTextItem;
      const text = item.str ?? '';
      const y = Array.isArray(item.transform) ? item.transform[5] : null;

      if (lastY !== null && y !== null && Math.abs(y - lastY) > 3) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        currentLine = text;
      } else {
        if (currentLine && text && !currentLine.endsWith(' ') && !text.startsWith(' ')) {
          currentLine += ' ';
        }
        currentLine += text;
      }

      if (item.hasEOL) {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        currentLine = '';
        lastY = null;
      } else if (y !== null) {
        lastY = y;
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }

    if (lines.length > 0) {
      pageTexts.push(lines.join('\n'));
    }
  }

  return pageTexts.join('\n\n').trim();
}

export async function extractDocxTextOffline(file: File): Promise<string> {
  const mammothMod = await import('mammoth/mammoth.browser.min.js');
  const mammoth = (mammothMod.default ?? mammothMod) as {
    extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
  };
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return (result.value ?? '').trim();
}
