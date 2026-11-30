import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import type { ArticleData, CarouselData, CarouselSlide } from '../types/studio';
import { composeDraftFromLk3 } from './articleUtils';
import { downloadBlob, sanitizeFilename } from './download';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 0
) {
  ctx.save();
  if (radius > 0) {
    drawRoundedRect(ctx, x, y, w, h, radius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
  }

  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = x;
  let offsetY = y;

  if (imgRatio > boxRatio) {
    drawH = h;
    drawW = h * imgRatio;
    offsetX = x - (drawW - w) / 2;
  } else {
    drawW = w;
    drawH = w / imgRatio;
    offsetY = y - (drawH - h) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

export async function renderCarouselSlideToCanvas(
  canvas: HTMLCanvasElement,
  carousel: CarouselData,
  slide: CarouselSlide,
  slideIndex: number,
  totalSlides: number
): Promise<void> {
  const W = carousel.width || 1080;
  const H = carousel.height || 1350;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isNavyTemplate = carousel.templateId === 'navy-editorial';
  const isCleanBlue = carousel.templateId === 'clean-blue';
  const isWarmAccent = carousel.templateId === 'warm-accent';
  const isMinimalGrid = carousel.templateId === 'minimal-grid';

  const bgColor = isNavyTemplate ? carousel.primaryColor : carousel.backgroundColor;
  const fgColor = isNavyTemplate ? '#FFFFFF' : carousel.textColor;
  const mutedFg = isNavyTemplate ? 'rgba(255,255,255,0.74)' : '#475569';
  const fontStack =
    carousel.fontFamily === 'Georgia'
      ? 'Georgia, serif'
      : carousel.fontFamily === 'IBM Plex Mono'
      ? '"IBM Plex Mono", monospace'
      : '"Plus Jakarta Sans", sans-serif';

  // Background fill
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, W, H);

  // Subtle template visual structure
  if (isNavyTemplate) {
    // Architectural corner frame & golden top rule
    ctx.fillStyle = carousel.accentColor;
    ctx.fillRect(88, 84, 120, 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, W - 96, H - 96);
  } else if (isCleanBlue) {
    // Crisp top header band
    ctx.fillStyle = carousel.primaryColor;
    ctx.fillRect(0, 0, W, 176);
    ctx.fillStyle = carousel.accentColor;
    ctx.fillRect(0, 176, W, 10);
  } else if (isWarmAccent) {
    // Soft neutral panel with golden footer accent
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, 56, 56, W - 112, H - 112, 32);
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = carousel.accentColor;
    ctx.fillRect(108, 120, 96, 12);
  } else if (isMinimalGrid) {
    // Subtle educational graph grid
    ctx.strokeStyle = 'rgba(16, 44, 88, 0.06)';
    ctx.lineWidth = 1.5;
    for (let x = 60; x < W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 60; y < H; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.fillStyle = carousel.primaryColor;
    ctx.fillRect(88, 96, 84, 10);
  }

  // Optional background image with measured contrast scrim
  let uploadedImg: HTMLImageElement | null = null;
  if (slide.imageDataUrl && slide.imageLayout !== 'none') {
    try {
      uploadedImg = await loadImage(slide.imageDataUrl);
    } catch {
      uploadedImg = null;
    }
  }

  if (uploadedImg && slide.imageLayout === 'background') {
    drawImageCover(ctx, uploadedImg, 0, 0, W, H, 0);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(16, 44, 88, 0.72)');
    grad.addColorStop(0.55, 'rgba(16, 44, 88, 0.80)');
    grad.addColorStop(1, 'rgba(16, 44, 88, 0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  const effectiveFg =
    uploadedImg && slide.imageLayout === 'background' ? '#FFFFFF' : fgColor;
  const effectiveMuted =
    uploadedImg && slide.imageLayout === 'background'
      ? 'rgba(255,255,255,0.8)'
      : mutedFg;

  // Header metadata row (role + page number)
  const marginX = isWarmAccent ? 108 : 88;
  const contentWidth = W - marginX * 2;
  const headerY = isCleanBlue ? 102 : 148;
  const headerColor =
    isCleanBlue && !(uploadedImg && slide.imageLayout === 'background')
      ? '#FFFFFF'
      : effectiveMuted;

  ctx.fillStyle = headerColor;
  ctx.font = `600 28px ${fontStack}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`0${slideIndex + 1} · ${slide.role}`, marginX, headerY);

  ctx.textAlign = 'right';
  ctx.fillText(`${slideIndex + 1} / ${totalSlides}`, W - marginX, headerY);

  // Content layout Y bounds
  let cursorY = isCleanBlue ? 256 : 240;

  if (uploadedImg && slide.imageLayout === 'top') {
    const imgHeight = 380;
    drawImageCover(ctx, uploadedImg, marginX, cursorY, contentWidth, imgHeight, 24);
    cursorY += imgHeight + 52;
  }

  // Alignment setup
  const align = slide.textAlign;
  const textX = align === 'center' ? W / 2 : marginX;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';

  // Slide Title
  const titleSize = carousel.titleFontSize || 62;
  ctx.fillStyle = effectiveFg;
  ctx.font = `700 ${titleSize}px ${fontStack}`;
  const titleLines = wrapTextLines(ctx, slide.title || 'Judul Halaman', contentWidth);
  const titleLineHeight = Math.round(titleSize * 1.24);

  // Vertically center Cover/Closing slide if no image
  if (
    (slide.role === 'Judul' || slide.role === 'Penutup') &&
    (!uploadedImg || slide.imageLayout === 'background')
  ) {
    cursorY = Math.max(cursorY, 390);
  }

  for (const line of titleLines.slice(0, 4)) {
    ctx.fillText(line, textX, cursorY);
    cursorY += titleLineHeight;
  }

  // Accent hairline divider below title
  cursorY += 20;
  ctx.fillStyle = carousel.accentColor;
  if (align === 'center') {
    ctx.fillRect(W / 2 - 64, cursorY, 128, 8);
  } else {
    ctx.fillRect(marginX, cursorY, 112, 8);
  }
  cursorY += 42;

  // Slide Body
  const bodySize = carousel.bodyFontSize || 34;
  ctx.fillStyle =
    uploadedImg && slide.imageLayout === 'background'
      ? 'rgba(255,255,255,0.94)'
      : isNavyTemplate
      ? 'rgba(255,255,255,0.9)'
      : '#334155';
  ctx.font = `400 ${bodySize}px ${fontStack}`;
  const bodyLines = wrapTextLines(ctx, slide.body || '', contentWidth);
  const bodyLineHeight = Math.round(bodySize * 1.52);

  const maxBodyBottom =
    uploadedImg && slide.imageLayout === 'bottom' ? H - 520 : H - 180;

  for (const line of bodyLines) {
    if (cursorY + bodyLineHeight > maxBodyBottom) break;
    ctx.fillText(line, textX, cursorY);
    cursorY += bodyLineHeight;
  }

  // Bottom image slot
  if (uploadedImg && slide.imageLayout === 'bottom') {
    const imgHeight = 340;
    const imgY = H - 150 - imgHeight;
    drawImageCover(ctx, uploadedImg, marginX, imgY, contentWidth, imgHeight, 24);
  }

  // Footer rule & credit
  const footerY = H - 96;
  ctx.strokeStyle =
    isNavyTemplate || (uploadedImg && slide.imageLayout === 'background')
      ? 'rgba(255,255,255,0.2)'
      : '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, footerY - 28);
  ctx.lineTo(W - marginX, footerY - 28);
  ctx.stroke();

  ctx.fillStyle = effectiveMuted;
  ctx.font = `500 24px ${fontStack}`;
  ctx.textBaseline = 'middle';

  const brandText = 'Digital Teacher Studio';
  const brandWidth = ctx.measureText(brandText).width;
  const maxLeftWidth = Math.max(180, contentWidth - brandWidth - 36);

  let leftFooter =
    slide.footerNote || 'Praktik Baik Guru SD/MI · Komdigi × INOVASI';
  if (ctx.measureText(leftFooter).width > maxLeftWidth) {
    while (leftFooter.length > 4 && ctx.measureText(`${leftFooter}…`).width > maxLeftWidth) {
      leftFooter = leftFooter.slice(0, -1).trimEnd();
    }
    leftFooter = `${leftFooter}…`;
  }

  ctx.textAlign = 'left';
  ctx.fillText(leftFooter, marginX, footerY + 8);

  ctx.textAlign = 'right';
  ctx.fillText(brandText, W - marginX, footerY + 8);
}

export async function exportSlideAsPng(
  carousel: CarouselData,
  slideIndex: number,
  projectName: string
): Promise<void> {
  const slide = carousel.slides[slideIndex];
  if (!slide) return;
  const offscreen = document.createElement('canvas');
  await renderCarouselSlideToCanvas(
    offscreen,
    carousel,
    slide,
    slideIndex,
    carousel.slides.length
  );
  const blob = await new Promise<Blob | null>((resolve) =>
    offscreen.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return;
  const filename = `${sanitizeFilename(projectName, 'carousel')}-halaman-${slideIndex + 1}.png`;
  downloadBlob(blob, filename);
}

export async function exportCarouselAsPdf(
  carousel: CarouselData,
  projectName: string
): Promise<void> {
  // 1080 x 1350 ratio => 216 x 270 mm (4:5 portrait)
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [216, 270],
  });

  const offscreen = document.createElement('canvas');
  for (let i = 0; i < carousel.slides.length; i++) {
    if (i > 0) pdf.addPage([216, 270], 'portrait');
    await renderCarouselSlideToCanvas(
      offscreen,
      carousel,
      carousel.slides[i],
      i,
      carousel.slides.length
    );
    const dataUrl = offscreen.toDataURL('image/png');
    pdf.addImage(dataUrl, 'PNG', 0, 0, 216, 270);
  }

  pdf.save(`${sanitizeFilename(projectName, 'carousel')}-carousel.pdf`);
}

export async function exportCarouselAsZip(
  carousel: CarouselData,
  projectName: string
): Promise<void> {
  const zip = new JSZip();
  const folder = zip.folder(sanitizeFilename(projectName, 'carousel-praktik-baik'));
  const offscreen = document.createElement('canvas');

  for (let i = 0; i < carousel.slides.length; i++) {
    await renderCarouselSlideToCanvas(
      offscreen,
      carousel,
      carousel.slides[i],
      i,
      carousel.slides.length
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      offscreen.toBlob((b) => resolve(b), 'image/png')
    );
    if (blob && folder) {
      const idx = String(i + 1).padStart(2, '0');
      const roleSlug = sanitizeFilename(carousel.slides[i].role, 'slide');
      folder.file(`${idx}-${roleSlug}.png`, blob);
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(zipBlob, `${sanitizeFilename(projectName, 'carousel')}-semua-halaman.zip`);
}

export function exportArticleAsPdf(
  article: ArticleData,
  meta: { teacherName: string; schoolName: string }
): void {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const margin = 20;
  const maxWidth = 170;
  let y = 24;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(17);
  pdf.setTextColor(16, 44, 88);
  const titleLines = pdf.splitTextToSize(
    article.workingTitle || 'Artikel Praktik Baik Pendidikan',
    maxWidth
  );
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 7 + 4;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    `${meta.teacherName || 'Guru SD/MI'} | ${meta.schoolName || 'Kabupaten Lombok Barat'} | Komdigi × INOVASI`,
    margin,
    y
  );
  y += 6;

  pdf.setDrawColor(203, 213, 225);
  pdf.line(margin, y, margin + maxWidth, y);
  y += 10;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  pdf.setTextColor(30, 41, 59);

  const body = article.editorText.trim() || composeDraftFromLk3(article);
  const paragraphs = body.split(/\n{2,}/);

  for (const para of paragraphs) {
    const lines = pdf.splitTextToSize(para.replace(/\n/g, ' '), maxWidth);
    for (const line of lines) {
      if (y > 272) {
        pdf.addPage();
        y = 22;
      }
      pdf.text(line, margin, y);
      y += 6;
    }
    y += 4;
  }

  pdf.save(`${sanitizeFilename(article.workingTitle, 'artikel-praktik-baik')}.pdf`);
}
