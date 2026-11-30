import type { ArticleData, CarouselSlide, CarouselSlideRole } from '../types/studio';

export interface WordCountStatus {
  words: number;
  characters: number;
  status: 'kosong' | 'kurang' | 'ideal' | 'berlebih';
  label: string;
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function evaluateArticleWordCount(text: string): WordCountStatus {
  const words = countWords(text);
  const characters = text.trim().length;

  if (words === 0) {
    return {
      words,
      characters,
      status: 'kosong',
      label: 'Belum ada draf artikel (target 300–500 kata)',
    };
  }
  if (words < 300) {
    return {
      words,
      characters,
      status: 'kurang',
      label: `Kurang ${300 - words} kata dari target minimal 300 kata`,
    };
  }
  if (words <= 500) {
    return {
      words,
      characters,
      status: 'ideal',
      label: 'Memenuhi target ideal 300–500 kata',
    };
  }
  return {
    words,
    characters,
    status: 'berlebih',
    label: `Melebihi ${words - 500} kata dari batas target 500 kata`,
  };
}

export function composeDraftFromLk3(article: ArticleData): string {
  const sections: string[] = [];
  if (article.workingTitle.trim()) {
    sections.push(article.workingTitle.trim());
  }
  if (article.problem.trim()) {
    sections.push(article.problem.trim());
  }
  if (article.action.trim()) {
    sections.push(article.action.trim());
  }
  if (article.result.trim()) {
    sections.push(article.result.trim());
  }
  if (article.reflection.trim()) {
    sections.push(article.reflection.trim());
  }
  return sections.join('\n\n');
}

function splitActionIntoTwo(actionText: string): [string, string] {
  const clean = actionText.trim();
  if (!clean) {
    return [
      'Tuliskan langkah pertama penerapan media atau aktivitas pembelajaran di kelas.',
      'Tuliskan langkah lanjutan atau pendampingan murid pada tahap kedua.',
    ];
  }

  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length >= 2) {
    const mid = Math.ceil(sentences.length / 2);
    return [sentences.slice(0, mid).join(' '), sentences.slice(mid).join(' ')];
  }

  const words = clean.split(/\s+/);
  if (words.length >= 10) {
    const mid = Math.ceil(words.length / 2);
    return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
  }

  return [clean, 'Lanjutkan dengan sesi latihan terbimbing dan refleksi singkat bersama murid.'];
}

function truncateSlideText(text: string, maxChars = 240): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1).trimEnd()}…`;
}

export function buildCarouselSlidesFromArticle(
  article: ArticleData,
  authorLine: string,
  includeClosing = true
): CarouselSlide[] {
  const [aksi1, aksi2] = splitActionIntoTwo(article.action);
  const footer = authorLine.trim() || 'Praktik Baik Guru SD/MI · Komdigi × INOVASI';

  const makeSlide = (
    index: number,
    role: CarouselSlideRole,
    title: string,
    body: string
  ): CarouselSlide => ({
    id: `slide-${Date.now()}-${index}`,
    role,
    title,
    body: truncateSlideText(body),
    footerNote: footer,
    imageDataUrl: null,
    imageLayout: 'none',
    textAlign: role === 'Judul' || role === 'Penutup' ? 'center' : 'left',
  });

  const slides: CarouselSlide[] = [
    makeSlide(
      1,
      'Judul',
      article.workingTitle.trim() || 'Praktik Baik Pembelajaran di Kelas',
      article.supportingMaterials.trim()
        ? `Bahan pendukung: ${article.supportingMaterials.trim()}`
        : 'Berbagi pengalaman nyata pembelajaran bermakna untuk sesama pendidik.'
    ),
    makeSlide(
      2,
      'Masalah',
      'Tantangan di Kelas',
      article.problem.trim() || 'Tuliskan tantangan belajar yang dialami murid sebelum aksi dilakukan.'
    ),
    makeSlide(3, 'Aksi 1', 'Langkah Aksi 1', aksi1),
    makeSlide(4, 'Aksi 2', 'Langkah Aksi 2', aksi2),
    makeSlide(
      5,
      'Hasil',
      'Perubahan yang Diamati',
      article.result.trim() || 'Tuliskan hasil pengamatan nyata berdasarkan catatan guru.'
    ),
    makeSlide(
      6,
      'Refleksi',
      'Refleksi & Pembelajaran Guru',
      article.reflection.trim() || 'Tuliskan hal yang berjalan baik dan rencana perbaikan ke depan.'
    ),
  ];

  if (includeClosing) {
    slides.push(
      makeSlide(
        7,
        'Penutup',
        'Mari Berbagi Praktik Baik',
        'Simpan atau adaptasi ide ini sesuai konteks kelas Bapak/Ibu. Baca artikel lengkapnya di situs praktik baik guru.'
      )
    );
  }

  return slides;
}

export function formatArticleAsPlainText(
  article: ArticleData,
  meta: { teacherName: string; schoolName: string }
): string {
  const wordStats = evaluateArticleWordCount(article.editorText);
  const claims = article.claimVerifications
    .map(
      (c, i) =>
        `${i + 1}. [${c.verifiedByTeacher ? 'Terverifikasi Guru' : 'Perlu Verifikasi'}] ${c.claim} — Bukti: ${c.evidenceSource || '(belum diisi)'}`
    )
    .join('\n');

  return [
    article.workingTitle || 'Artikel Praktik Baik',
    `Penulis: ${meta.teacherName || '-'} | Sekolah: ${meta.schoolName || '-'}`,
    `Jumlah Kata: ${wordStats.words} kata`,
    '------------------------------------------------------------',
    '',
    article.editorText || composeDraftFromLk3(article),
    '',
    '------------------------------------------------------------',
    'RINGKASAN CATATAN LK 3 BAGIAN A',
    `Masalah: ${article.problem || '-'}`,
    `Aksi: ${article.action || '-'}`,
    `Hasil: ${article.result || '-'}`,
    `Refleksi: ${article.reflection || '-'}`,
    `Bahan Pendukung: ${article.supportingMaterials || '-'}`,
    '',
    'DAFTAR VERIFIKASI KLAIM & BUKTI:',
    claims || '(Belum ada daftar verifikasi klaim)',
  ].join('\n');
}

export function formatArticleAsWordHtml(
  article: ArticleData,
  meta: { teacherName: string; schoolName: string }
): string {
  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const bodyText = article.editorText.trim() || composeDraftFromLk3(article);
  const paragraphs = bodyText
    .split(/\n{2,}/)
    .map((p) => `<p style="line-height:1.7;margin:0 0 12px 0;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
    .join('\n');

  const claimsRows = article.claimVerifications
    .map(
      (c) =>
        `<tr><td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(c.claim)}</td><td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(c.evidenceSource)}</td><td style="border:1px solid #cbd5e1;padding:6px;">${c.verifiedByTeacher ? 'Terverifikasi' : 'Belum'}</td></tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(article.workingTitle || 'Artikel Praktik Baik')}</title>
</head>
<body style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #1E293B; max-width: 720px; margin: 32px auto;">
  <h1 style="color:#102C58;font-size:24px;margin-bottom:6px;">${escapeHtml(article.workingTitle || 'Artikel Praktik Baik')}</h1>
  <p style="color:#64748B;font-size:13px;margin-top:0;">${escapeHtml(meta.teacherName || 'Guru SD/MI')} · ${escapeHtml(meta.schoolName || 'Kabupaten Lombok Barat')} · Komdigi × INOVASI</p>
  <hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;" />
  ${paragraphs}
  <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;" />
  <h2 style="color:#102C58;font-size:16px;">Verifikasi Klaim dan Bukti (LK 3 Bagian A)</h2>
  <table style="width:100%;border-collapse:collapse;font-size:13px;">
    <thead>
      <tr style="background:#f8fafc;">
        <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Klaim</th>
        <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Sumber Bukti Guru</th>
        <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Status</th>
      </tr>
    </thead>
    <tbody>
      ${claimsRows || '<tr><td colspan="3" style="border:1px solid #cbd5e1;padding:6px;">Belum ada catatan klaim.</td></tr>'}
    </tbody>
  </table>
</body>
</html>`;
}
