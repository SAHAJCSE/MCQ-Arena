import type { ExportSummaryData } from './exportMetrics';
import { sanitizeExportFilename } from './exportMetrics';

export type CardTheme = 'light' | 'dark';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 760;

interface CardPalette {
  outerBg: string;
  cardBg: string;
  cardBorder: string;
  divider: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  brandViolet: string;
  correctBg: string;
  correctBorder: string;
  correctText: string;
  correctSolid: string;
  incorrectBg: string;
  incorrectBorder: string;
  incorrectText: string;
  incorrectSolid: string;
  skippedBg: string;
  skippedBorder: string;
  skippedText: string;
  skippedSolid: string;
  trackBg: string;
}

const LIGHT_PALETTE: CardPalette = {
  outerBg: '#F8F7FC',
  cardBg: '#FFFFFF',
  cardBorder: '#E2E8F0',
  divider: '#E2E8F0',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  brandViolet: '#6D28D9',
  correctBg: '#ECFDF5',
  correctBorder: '#A7F3D0',
  correctText: '#047857',
  correctSolid: '#10B981',
  incorrectBg: '#FFF1F2',
  incorrectBorder: '#FECDD3',
  incorrectText: '#BE123C',
  incorrectSolid: '#F43F5E',
  skippedBg: '#F8FAFC',
  skippedBorder: '#E2E8F0',
  skippedText: '#334155',
  skippedSolid: '#94A3B8',
  trackBg: '#E2E8F0',
};

const DARK_PALETTE: CardPalette = {
  outerBg: '#0B0B0F',
  cardBg: '#13131A',
  cardBorder: '#27272A',
  divider: '#27272A',
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  brandViolet: '#A855F7',
  correctBg: '#052E24',
  correctBorder: '#065F46',
  correctText: '#6EE7B7',
  correctSolid: '#10B981',
  incorrectBg: '#36121A',
  incorrectBorder: '#881337',
  incorrectText: '#FDA4AF',
  incorrectSolid: '#F43F5E',
  skippedBg: '#0F1016',
  skippedBorder: '#27272A',
  skippedText: '#E2E8F0',
  skippedSolid: '#52525B',
  trackBg: '#27272A',
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length === maxLines) {
          lines[maxLines - 1] = truncateToWidth(ctx, lines[maxLines - 1] + ' ' + word, maxWidth);
          return lines;
        }
      }
      current = word;
    }
  }
  if (current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else {
      lines[maxLines - 1] = truncateToWidth(ctx, lines[maxLines - 1] + ' ' + current, maxWidth);
    }
  }
  return lines;
}

function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1).trimEnd();
  }
  return `${truncated}…`;
}

function toPdfSafeText(text: string): string {
  return text
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u00B7/g, '|')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

/**
 * Renders a crisp, share-ready result summary card onto the supplied HTMLCanvasElement.
 * Uses pure Canvas 2D so exports work 100% offline with zero Tailwind oklch/CORS issues.
 */
export function renderResultCardToCanvas(
  canvas: HTMLCanvasElement,
  summary: ExportSummaryData,
  theme: CardTheme = 'light',
  scale = 2
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = Math.round(CARD_WIDTH * scale);
  canvas.height = Math.round(CARD_HEIGHT * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const p = theme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
  const displayFont = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  const bodyFont = '"DM Sans", system-ui, -apple-system, sans-serif';
  const monoFont = '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace';

  // Outer canvas padding backdrop
  ctx.fillStyle = p.outerBg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Main card surface
  const pad = 36;
  const cardX = pad;
  const cardY = pad;
  const cardW = CARD_WIDTH - pad * 2;
  const cardH = CARD_HEIGHT - pad * 2;
  const innerX = cardX + 52;
  const innerW = cardW - 104;

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fillStyle = p.cardBg;
  ctx.fill();
  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Clip top tricolor accent bar cleanly inside rounded card
  ctx.clip();
  const barGrad = ctx.createLinearGradient(cardX, 0, cardX + cardW, 0);
  barGrad.addColorStop(0, '#10B981');
  barGrad.addColorStop(0.5, '#7C3AED');
  barGrad.addColorStop(1, '#F43F5E');
  ctx.fillStyle = barGrad;
  ctx.fillRect(cardX, cardY, cardW, 8);
  ctx.restore();

  // Header: Brand Wordmark (left) & Mode/Date metadata (right)
  const headerY = cardY + 62;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `800 30px ${displayFont}`;
  ctx.fillStyle = p.textPrimary;
  ctx.fillText('MCQ', innerX, headerY);
  const mcqWidth = ctx.measureText('MCQ ').width;
  ctx.fillStyle = p.brandViolet;
  ctx.fillText('Arena', innerX + mcqWidth, headerY);

  ctx.textAlign = 'right';
  ctx.font = `600 18px ${bodyFont}`;
  ctx.fillStyle = p.textMuted;
  const metaRightParts = [summary.examModeLabel];
  if (summary.challengeCode) metaRightParts.push(`Code ${summary.challengeCode}`);
  metaRightParts.push(summary.completedDateLabel);
  ctx.fillText(metaRightParts.join('  ·  '), innerX + innerW, headerY - 2);

  // Kicker line (Participant name + Verdict — clean unboxed text)
  let cursorY = headerY + 56;
  ctx.textAlign = 'left';
  ctx.font = `600 18px ${bodyFont}`;
  const verdictColor =
    summary.performanceTone === 'strong'
      ? p.correctText
      : summary.performanceTone === 'solid'
        ? p.brandViolet
        : p.incorrectText;

  if (summary.participantName) {
    ctx.fillStyle = p.textSecondary;
    ctx.fillText(summary.participantName, innerX, cursorY);
    const nameW = ctx.measureText(summary.participantName).width;
    ctx.fillStyle = p.textMuted;
    ctx.fillText('  ·  ', innerX + nameW, cursorY);
    const sepW = ctx.measureText('  ·  ').width;
    ctx.fillStyle = verdictColor;
    ctx.fillText(summary.performanceLabel, innerX + nameW + sepW, cursorY);
  } else {
    ctx.fillStyle = verdictColor;
    ctx.fillText(summary.performanceLabel, innerX, cursorY);
  }

  // Exam title (up to 2 balanced lines)
  cursorY += 46;
  ctx.font = `700 38px ${displayFont}`;
  ctx.fillStyle = p.textPrimary;
  const titleLines = wrapCanvasText(ctx, summary.examTitle, innerW, 2);
  for (const line of titleLines) {
    ctx.fillText(line, innerX, cursorY);
    cursorY += 48;
  }

  // Hairline divider
  const dividerY = Math.max(cursorY + 2, cardY + 226);
  ctx.fillStyle = p.divider;
  ctx.fillRect(innerX, dividerY, innerW, 1.5);

  // Hero Score & Secondary Metrics Row
  const metricsTopY = dividerY + 48;
  ctx.textAlign = 'left';
  ctx.font = `500 17px ${bodyFont}`;
  ctx.fillStyle = p.textMuted;
  ctx.fillText('Total score', innerX, metricsTopY);

  const scoreAccent =
    summary.performanceTone === 'review' ? p.incorrectSolid : p.correctSolid;
  const accuracyAccent = summary.accuracy < 50 && summary.attemptedCount > 0 ? p.incorrectSolid : p.correctSolid;

  const scoreY = metricsTopY + 72;
  ctx.font = `700 68px ${monoFont}`;
  ctx.fillStyle = scoreAccent;
  const obtainedText = summary.scoreLabel.split(' / ')[0];
  ctx.fillText(obtainedText, innerX, scoreY);
  const obtainedW = ctx.measureText(obtainedText).width;
  ctx.font = `400 36px ${monoFont}`;
  ctx.fillStyle = p.textMuted;
  ctx.fillText(` / ${summary.scoreLabel.split(' / ')[1]}`, innerX + obtainedW, scoreY - 4);

  // Right-aligned metrics cluster (Percentage, Accuracy, optional Time)
  const rightColumns: { label: string; value: string; color: string }[] = [
    { label: 'Percentage', value: summary.percentageLabel, color: p.textPrimary },
    { label: 'Accuracy', value: summary.accuracyLabel, color: accuracyAccent },
  ];
  if (summary.durationLabel) {
    rightColumns.push({ label: 'Time', value: summary.durationLabel, color: p.textPrimary });
  }

  const colGap = 54;
  let colRightX = innerX + innerW;
  for (let i = rightColumns.length - 1; i >= 0; i -= 1) {
    const col = rightColumns[i];
    ctx.textAlign = 'right';
    ctx.font = `500 17px ${bodyFont}`;
    ctx.fillStyle = p.textMuted;
    ctx.fillText(col.label, colRightX, metricsTopY);

    ctx.font = `700 40px ${monoFont}`;
    ctx.fillStyle = col.color;
    ctx.fillText(col.value, colRightX, scoreY - 6);
    const maxW = Math.max(ctx.measureText(col.value).width, ctx.measureText(col.label).width);
    colRightX -= Math.max(108, maxW) + colGap;
  }

  // Stacked Performance Distribution Bar
  const barY = dividerY + 170;
  const barH = 16;
  ctx.save();
  drawRoundedRect(ctx, innerX, barY, innerW, barH, 8);
  ctx.fillStyle = p.trackBg;
  ctx.fill();
  ctx.clip();

  let segX = innerX;
  const segments = [
    { ratio: summary.correctRatio, color: p.correctSolid },
    { ratio: summary.incorrectRatio, color: p.incorrectSolid },
    { ratio: summary.unattemptedRatio, color: p.skippedSolid },
  ];
  for (const seg of segments) {
    if (seg.ratio <= 0) continue;
    const w = Math.max(0, innerW * seg.ratio);
    ctx.fillStyle = seg.color;
    ctx.fillRect(segX, barY, w + 0.5, barH);
    segX += w;
  }
  ctx.restore();

  // 3-Column Stat Boxes (Correct / Incorrect / Skipped)
  const gridY = barY + 40;
  const cardGap = 24;
  const statW = (innerW - cardGap * 2) / 3;
  const statH = 112;

  const stats = [
    {
      label: 'Correct',
      value: String(summary.correctCount),
      pct: `${Math.round(summary.correctRatio * 100)}% of total`,
      bg: p.correctBg,
      border: p.correctBorder,
      labelColor: p.correctText,
      valueColor: p.correctText,
    },
    {
      label: 'Incorrect',
      value: String(summary.incorrectCount),
      pct: `${Math.round(summary.incorrectRatio * 100)}% of total`,
      bg: p.incorrectBg,
      border: p.incorrectBorder,
      labelColor: p.incorrectText,
      valueColor: p.incorrectText,
    },
    {
      label: 'Skipped',
      value: String(summary.unattemptedCount),
      pct: `${Math.round(summary.unattemptedRatio * 100)}% of total`,
      bg: p.skippedBg,
      border: p.skippedBorder,
      labelColor: p.textSecondary,
      valueColor: p.skippedText,
    },
  ];

  stats.forEach((stat, idx) => {
    const sx = innerX + idx * (statW + cardGap);
    drawRoundedRect(ctx, sx, gridY, statW, statH, 16);
    ctx.fillStyle = stat.bg;
    ctx.fill();
    ctx.strokeStyle = stat.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `600 17px ${bodyFont}`;
    ctx.fillStyle = stat.labelColor;
    ctx.fillText(stat.label, sx + 24, gridY + 34);

    ctx.font = `700 40px ${monoFont}`;
    ctx.fillStyle = stat.valueColor;
    ctx.fillText(stat.value, sx + 24, gridY + 86);

    ctx.textAlign = 'right';
    ctx.font = `500 15px ${bodyFont}`;
    ctx.fillStyle = p.textMuted;
    ctx.fillText(stat.pct, sx + statW - 22, gridY + 82);
  });

  // Footer hairline row
  const footerLineY = cardY + cardH - 68;
  ctx.fillStyle = p.divider;
  ctx.fillRect(innerX, footerLineY, innerW, 1.5);

  const footerTextY = footerLineY + 40;
  ctx.textAlign = 'left';
  ctx.font = `500 16px ${bodyFont}`;
  ctx.fillStyle = p.textMuted;
  ctx.fillText(summary.markingSchemeLabel, innerX, footerTextY);

  ctx.textAlign = 'right';
  ctx.font = `600 16px ${bodyFont}`;
  ctx.fillStyle = p.textSecondary;
  ctx.fillText(`${summary.totalQuestions} questions  ·  MCQ Arena`, innerX + innerW, footerTextY);
}

export async function renderResultCardBlob(
  summary: ExportSummaryData,
  theme: CardTheme
): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Image export is only available in the browser.');
  }
  const canvas = document.createElement('canvas');
  renderResultCardToCanvas(canvas, summary, theme, 2);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Could not generate PNG image.'));
        }
      },
      'image/png',
      1
    );
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadResultPng(
  summary: ExportSummaryData,
  theme: CardTheme,
  dateIso?: string
): Promise<string> {
  const blob = await renderResultCardBlob(summary, theme);
  const filename = sanitizeExportFilename(summary.examTitle, 'png', dateIso);
  triggerBlobDownload(blob, filename);
  return filename;
}

export function canNativeShareFiles(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  if (typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const probe = new File([new Uint8Array([0])], 'probe.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareResultPng(
  summary: ExportSummaryData,
  theme: CardTheme,
  dateIso?: string
): Promise<'shared' | 'downloaded'> {
  const blob = await renderResultCardBlob(summary, theme);
  const filename = sanitizeExportFilename(summary.examTitle, 'png', dateIso);
  const file = new File([blob], filename, { type: 'image/png' });

  if (canNativeShareFiles()) {
    try {
      await navigator.share({
        title: `${summary.examTitle} - Result`,
        text: `Scored ${summary.scoreLabel} (${summary.percentageLabel}, ${summary.accuracyLabel} accuracy) on MCQ Arena.`,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  triggerBlobDownload(blob, filename);
  return 'downloaded';
}

/**
 * Generates a crisp, paginated A4 PDF performance summary using jsPDF vector primitives.
 */
export async function downloadResultPdf(
  summary: ExportSummaryData,
  options?: {
    includeBreakdown?: boolean;
    dateIso?: string;
  }
): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const pageW = 210;
  const pageH = 297;
  const margin = 16;
  const contentW = pageW - margin * 2;
  const footerReserve = 16;
  let y = 0;

  const drawPageChrome = (isFirst: boolean) => {
    // Top tricolor accent bar
    const segW = pageW / 3;
    doc.setFillColor(16, 185, 129); // Emerald
    doc.rect(0, 0, segW, 2.5, 'F');
    doc.setFillColor(124, 58, 237); // Violet
    doc.rect(segW, 0, segW, 2.5, 'F');
    doc.setFillColor(244, 63, 94); // Rose
    doc.rect(segW * 2, 0, segW, 2.5, 'F');

    if (isFirst) {
      y = 17;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(17);
      doc.setTextColor(15, 23, 42);
      doc.text('MCQ ', margin, y);
      const mcqW = doc.getTextWidth('MCQ ');
      doc.setTextColor(109, 40, 217);
      doc.text('Arena', margin + mcqW, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        toPdfSafeText(`Exam Performance Summary | ${summary.completedDateLabel}`),
        pageW - margin,
        y - 0.5,
        { align: 'right' }
      );
      y += 6;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.35);
      doc.line(margin, y, pageW - margin, y);
      y += 10;
    } else {
      y = 15;
    }
  };

  drawPageChrome(true);

  // Kicker / participant / verdict line
  const verdictColor: [number, number, number] =
    summary.performanceTone === 'strong'
      ? [4, 120, 87]
      : summary.performanceTone === 'solid'
        ? [109, 40, 217]
        : [190, 18, 60];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(verdictColor[0], verdictColor[1], verdictColor[2]);
  const kickerParts = [summary.examModeLabel];
  if (summary.challengeCode) kickerParts.push(`Code ${summary.challengeCode}`);
  kickerParts.push(summary.performanceLabel);
  doc.text(toPdfSafeText(kickerParts.join('  |  ')), margin, y);
  y += 8;

  // Exam title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(toPdfSafeText(summary.examTitle), contentW) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 8 + 1;

  // Optional participant name
  if (summary.participantName) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(71, 85, 105);
    doc.text(toPdfSafeText(`Candidate: ${summary.participantName}`), margin, y);
    y += 6;
  }

  // Marking scheme line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(toPdfSafeText(summary.markingSchemeLabel), margin, y);
  y += 9;

  // Hero Score Panel
  const heroH = 34;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentW, heroH, 3, 3, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Total Score', margin + 8, y + 9);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(16, 185, 129);
  const [obtPart, totPart] = summary.scoreLabel.split(' / ');
  doc.text(obtPart, margin + 8, y + 23);
  const obtW = doc.getTextWidth(obtPart);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(100, 116, 139);
  doc.text(` / ${totPart}`, margin + 8 + obtW, y + 22);

  // Secondary metrics on the right inside hero panel
  const secCols: { label: string; value: string; color: [number, number, number] }[] = [
    { label: 'Percentage', value: summary.percentageLabel, color: [15, 23, 42] },
    { label: 'Accuracy', value: summary.accuracyLabel, color: [16, 185, 129] },
    {
      label: summary.durationLabel ? 'Time Taken' : 'Attempted',
      value: summary.durationLabel ?? `${summary.attemptedCount}/${summary.totalQuestions}`,
      color: [15, 23, 42],
    },
  ];
  const colSpacing = 33;
  secCols.forEach((col, i) => {
    const cx = pageW - margin - 8 - (secCols.length - 1 - i) * colSpacing;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(col.label, cx, y + 9, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(col.color[0], col.color[1], col.color[2]);
    doc.text(col.value, cx, y + 22, { align: 'right' });
  });

  y += heroH + 8;

  // Stacked distribution bar
  const barH = 5.5;
  doc.setFillColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, barH, 2.5, 2.5, 'F');
  let bx = margin;
  if (summary.correctRatio > 0) {
    const w = contentW * summary.correctRatio;
    doc.setFillColor(16, 185, 129);
    doc.rect(bx, y, w, barH, 'F');
    bx += w;
  }
  if (summary.incorrectRatio > 0) {
    const w = contentW * summary.incorrectRatio;
    doc.setFillColor(244, 63, 94);
    doc.rect(bx, y, w, barH, 'F');
    bx += w;
  }
  if (summary.unattemptedRatio > 0) {
    const w = contentW * summary.unattemptedRatio;
    doc.setFillColor(148, 163, 184);
    doc.rect(bx, y, w, barH, 'F');
  }
  y += barH + 8;

  // 3 KPI Boxes: Correct, Incorrect, Skipped
  const gap = 5;
  const boxW = (contentW - gap * 2) / 3;
  const boxH = 24;
  const boxes: {
    label: string;
    value: string;
    sub: string;
    fill: [number, number, number];
    border: [number, number, number];
    text: [number, number, number];
  }[] = [
    {
      label: 'Correct',
      value: String(summary.correctCount),
      sub: `${Math.round(summary.correctRatio * 100)}% of total`,
      fill: [236, 253, 245],
      border: [167, 243, 208],
      text: [4, 120, 87],
    },
    {
      label: 'Incorrect',
      value: String(summary.incorrectCount),
      sub: `${Math.round(summary.incorrectRatio * 100)}% of total`,
      fill: [255, 241, 242],
      border: [254, 205, 211],
      text: [190, 18, 60],
    },
    {
      label: 'Skipped',
      value: String(summary.unattemptedCount),
      sub: `${Math.round(summary.unattemptedRatio * 100)}% of total`,
      fill: [248, 250, 252],
      border: [226, 232, 240],
      text: [51, 65, 85],
    },
  ];

  boxes.forEach((box, idx) => {
    const sx = margin + idx * (boxW + gap);
    doc.setFillColor(box.fill[0], box.fill[1], box.fill[2]);
    doc.setDrawColor(box.border[0], box.border[1], box.border[2]);
    doc.setLineWidth(0.35);
    doc.roundedRect(sx, y, boxW, boxH, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(box.text[0], box.text[1], box.text[2]);
    doc.text(box.label, sx + 5, y + 7.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(box.value, sx + 5, y + 17.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(box.sub, sx + boxW - 5, y + 17, { align: 'right' });
  });

  y += boxH + 12;

  // Optional Question-by-Question Breakdown
  const includeBreakdown = options?.includeBreakdown ?? true;
  if (includeBreakdown && summary.breakdownRows.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Question-by-Question Breakdown (${summary.breakdownRows.length})`,
      margin,
      y
    );
    y += 6;

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);

    for (const row of summary.breakdownRows) {
      const qLines = doc.splitTextToSize(
        toPdfSafeText(`Q${row.number}. ${row.questionText}`),
        contentW - 36
      ) as string[];
      const yourLines = doc.splitTextToSize(
        toPdfSafeText(`Your answer: ${row.selectedText}`),
        contentW - 10
      ) as string[];
      const correctLines =
        row.status !== 'correct'
          ? (doc.splitTextToSize(
              toPdfSafeText(`Correct answer: ${row.correctText}`),
              contentW - 10
            ) as string[])
          : [];

      const rowH =
        6 + qLines.length * 4.5 + yourLines.length * 4 + correctLines.length * 4 + 4;

      if (y + rowH > pageH - footerReserve) {
        doc.addPage();
        drawPageChrome(false);
      }

      doc.setFillColor(row.number % 2 === 0 ? 248 : 255, row.number % 2 === 0 ? 250 : 255, row.number % 2 === 0 ? 252 : 255);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, y, contentW, rowH, 2, 2, 'FD');

      let ry = y + 5.5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(qLines, margin + 4, ry);

      // Right-aligned status + marks
      const statusRgb: [number, number, number] =
        row.status === 'correct'
          ? [4, 120, 87]
          : row.status === 'incorrect'
            ? [190, 18, 60]
            : [100, 116, 139];
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(statusRgb[0], statusRgb[1], statusRgb[2]);
      doc.text(
        `${row.statusLabel} (${row.marksLabel})`,
        pageW - margin - 4,
        ry,
        { align: 'right' }
      );

      ry += qLines.length * 4.5 + 1.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(yourLines, margin + 4, ry);
      ry += yourLines.length * 4;

      if (correctLines.length > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(4, 120, 87);
        doc.text(correctLines, margin + 4, ry);
      }

      y += rowH + 3.5;
    }
  }

  // Stamp consistent footers on all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Generated by MCQ Arena', margin, pageH - 7.5);
    doc.text(`Page ${i} of ${pageCount}`, pageW - margin, pageH - 7.5, {
      align: 'right',
    });
  }

  const filename = sanitizeExportFilename(summary.examTitle, 'pdf', options?.dateIso);
  doc.save(filename);
  return filename;
}
