import type {
  CarouselSlide,
  CarouselSlideRole,
  StudioProject,
} from '../types/studio';

export type CarouselSourceMode = 'auto' | 'article' | 'media';
export type CarouselSlideCount = 5 | 6 | 7;

export interface CarouselGenerateOptions {
  slideCount: CarouselSlideCount;
  sourceMode: CarouselSourceMode;
  customBrief?: string;
}

const ROLE_PLANS: Record<CarouselSlideCount, CarouselSlideRole[]> = {
  5: ['Judul', 'Masalah', 'Aksi 1', 'Hasil', 'Penutup'],
  6: ['Judul', 'Masalah', 'Aksi 1', 'Aksi 2', 'Hasil', 'Penutup'],
  7: ['Judul', 'Masalah', 'Aksi 1', 'Aksi 2', 'Hasil', 'Refleksi', 'Penutup'],
};

function clipText(raw: string, maxLen: number): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.55 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function getAuthorFooter(project: StudioProject): string {
  const parts = [project.teacherName.trim(), project.schoolName.trim()].filter(Boolean);
  if (parts.length > 0) return parts.join(' · ');
  return 'Praktik Baik Guru SD/MI · Komdigi × INOVASI Lombok Barat';
}

function resolveProjectContext(project: StudioProject, sourceMode: CarouselSourceMode) {
  const media = project.learningMedia;
  const article = project.article;
  const hasArticleNotes = Boolean(
    article.problem.trim() || article.action.trim() || article.result.trim() || article.reflection.trim()
  );

  const preferArticle = sourceMode === 'article' || (sourceMode === 'auto' && hasArticleNotes);
  const preferMedia = sourceMode === 'media' || !preferArticle;

  const headline = preferMedia
    ? media.title.trim() || media.subjectTopic.trim() || project.name.trim() || 'Praktik Baik Pembelajaran'
    : article.workingTitle.trim() || media.title.trim() || project.name.trim() || 'Praktik Baik Pembelajaran';

  const topic = media.subjectTopic.trim() || headline;
  const classTag = `${media.schoolLevel} Kelas ${media.grade}`;
  const focusTag = media.focuses.join(', ') || 'Literasi & Numerasi';

  const problemText = preferMedia
    ? media.studentDifficulties.trim() ||
      article.problem.trim() ||
      `Murid ${classTag} memerlukan media konkret agar lebih mudah memahami topik ${topic}.`
    : article.problem.trim() ||
      media.studentDifficulties.trim() ||
      `Murid ${classTag} memerlukan pendampingan bertahap dalam memahami ${topic}.`;

  const action1Text = preferMedia
    ? media.classroomStrategy.trim() ||
      media.templateBlocks.find((b) => b.body.trim())?.body.trim() ||
      article.action.trim() ||
      `Guru memanfaatkan ${media.mediaType} "${headline}" di layar PID secara interaktif dan ramah anak.`
    : article.action.trim() ||
      media.classroomStrategy.trim() ||
      `Guru menerapkan media "${headline}" (${media.mediaType}) untuk mengaktifkan keterlibatan murid di kelas.`;

  const action2Text = [
    media.offlineAlternative.trim() ? `Alternatif luring: ${media.offlineAlternative.trim()}` : '',
    media.inclusiveAdaptation.trim() ? `Inklusif: ${media.inclusiveAdaptation.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' ') ||
    article.supportingMaterials.trim() ||
    `Dilengkapi LKPD cetak luring dan pendampingan inklusif agar seluruh murid ${classTag} dapat mengikuti pelajaran dengan nyaman.`;

  const resultText =
    article.result.trim() ||
    `Fokus capaian belajar ${classTag}: ${
      media.learningObjective.trim() || `murid memahami konsep inti ${topic} melalui eksplorasi aktif.`
    } (Catat hasil observasi kelas Bapak/Ibu secara jujur saat menerapkan media ini.)`;

  const reflectionText =
    article.reflection.trim() ||
    [media.pelitaLobarLink.trim(), media.bsanLink.trim()].filter(Boolean).join(' ') ||
    `Pembelajaran yang memadukan media visual, alternatif luring, dan prinsip BSAN membantu murid belajar lebih aman dan bermakna.`;

  return {
    headline,
    topic,
    classTag,
    focusTag,
    problemText,
    action1Text,
    action2Text,
    resultText,
    reflectionText,
    footer: getAuthorFooter(project),
  };
}

/**
 * Builds an anti-fabrication, zero-PII Carousel prompt for ChatGPT / Gemini
 * using the teacher's real LK 3 Article and/or LK 1 Learning Media notes.
 */
export function buildCarouselPrompt(
  project: StudioProject,
  options: CarouselGenerateOptions
): string {
  const ctx = resolveProjectContext(project, options.sourceMode);
  const roles = ROLE_PLANS[options.slideCount];
  const brief = options.customBrief?.trim();

  const sourceLabel =
    options.sourceMode === 'article'
      ? 'Catatan Artikel Praktik Baik (LK 3)'
      : options.sourceMode === 'media'
      ? 'Rancangan Media Pembelajaran (LK 1)'
      : 'Gabungan Artikel Praktik Baik (LK 3) & Rancangan Media (LK 1)';

  return [
    'PERAN (ROLE):',
    'Anda adalah desainer konten edukasi dan editor praktik baik guru SD/MI Kabupaten Lombok Barat (program Komdigi × INOVASI, PELITA LOBAR, dan BSAN).',
    '',
    'TUGAS (TASK):',
    `Susun naskah Carousel Visual edukatif tepat ${options.slideCount} halaman ukuran 1080×1350 px (rasio 4:5) yang ringkas, jelas dibaca di layar ponsel, dan langsung dapat disalin ke Carousel Studio.`,
    '',
    `SUMBER CATATAN ASLI GURU (${sourceLabel}):`,
    `- Judul / Topik: ${ctx.headline} (${ctx.topic})`,
    `- Jenjang & Fokus: ${ctx.classTag} · ${ctx.focusTag}`,
    `- Penulis / Sekolah: ${ctx.footer}`,
    `- Masalah / Tantangan Kelas: ${ctx.problemText}`,
    `- Aksi Pembelajaran Utama: ${ctx.action1Text}`,
    `- Dukungan Luring & Inklusif: ${ctx.action2Text}`,
    `- Tujuan / Hasil Pengamatan Guru: ${ctx.resultText}`,
    `- Refleksi & Kaitan PELITA LOBAR / BSAN: ${ctx.reflectionText}`,
    brief ? `- Arahan Tambahan Guru: ${brief}` : '',
    '',
    'ATURAN KETAT ANTI-FABRIKASI & PERLINDUNGAN ANAK:',
    '1. Gunakan HANYA informasi dari catatan guru di atas. DILARANG mengarang angka persentase, skor evaluasi, jumlah murid fiktif, atau kutipan palsu.',
    '2. DILARANG mencantumkan nama lengkap murid, NISN, alamat rumah, atau data pribadi anak.',
    '3. Gunakan bahasa Indonesia yang hangat, lugas, dan mudah dipahami rekan guru SD/MI.',
    '4. Setiap halaman: judul singkat maksimal 8 kata; isi ringkas maksimal 220 karakter (2–3 kalimat pendek atau 3 poin singkat).',
    '',
    'FORMAT KELUARAN (WAJIB JSON VALID agar dapat langsung ditempel ke aplikasi):',
    `Buat tepat ${options.slideCount} objek slide dengan urutan peran: ${roles.join(' -> ')}.`,
    '```json',
    '{',
    '  "slides": [',
    ...roles.map(
      (role, idx) =>
        `    { "role": "${role}", "title": "Judul singkat halaman ${idx + 1}", "body": "Isi ringkas 2-3 kalimat tanpa mengarang data.", "footerNote": "${ctx.footer}" }${
          idx < roles.length - 1 ? ',' : ''
        }`
    ),
    '  ]',
    '}',
    '```',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Generates 5–7 ready-to-render CarouselSlide items directly inside the app
 * strictly from the teacher's real LK 1 & LK 3 notes (deterministic offline/local-first).
 */
export function generateLocalCarouselSlides(
  project: StudioProject,
  options: CarouselGenerateOptions
): CarouselSlide[] {
  const ctx = resolveProjectContext(project, options.sourceMode);
  const roles = ROLE_PLANS[options.slideCount];
  const brief = options.customBrief?.trim();
  const ts = Date.now();

  const roleContent: Record<CarouselSlideRole, { title: string; body: string; align: 'left' | 'center' }> = {
    Judul: {
      title: clipText(ctx.headline, 68),
      body: clipText(
        brief
          ? `Praktik baik ${ctx.classTag} (${ctx.focusTag}) pada topik ${ctx.topic}. ${brief}`
          : `Praktik baik pembelajaran ${ctx.classTag} (${ctx.focusTag}) untuk topik ${ctx.topic} berbasis media interaktif & alternatif luring.`,
        210
      ),
      align: 'center',
    },
    Masalah: {
      title: 'Tantangan di Kelas Kami',
      body: clipText(ctx.problemText, 220),
      align: 'left',
    },
    'Aksi 1': {
      title: 'Langkah Praktik dengan Media',
      body: clipText(ctx.action1Text, 220),
      align: 'left',
    },
    'Aksi 2': {
      title: 'Siap Luring & Ramah Inklusif',
      body: clipText(ctx.action2Text, 220),
      align: 'left',
    },
    Hasil: {
      title: 'Capaian & Pengamatan Belajar',
      body: clipText(ctx.resultText, 220),
      align: 'left',
    },
    Refleksi: {
      title: 'Refleksi PELITA LOBAR & BSAN',
      body: clipText(ctx.reflectionText, 220),
      align: 'left',
    },
    Penutup: {
      title: 'Mari Berbagi Praktik Baik!',
      body: clipText(
        `Media "${ctx.headline}" siap diadaptasi untuk ${ctx.classTag} di sekolah Bapak/Ibu, baik di layar PID maupun secara luring dengan LKPD cetak.`,
        200
      ),
      align: 'center',
    },
  };

  return roles.map((role, idx) => {
    const item = roleContent[role];
    return {
      id: `slide-gen-${ts}-${idx + 1}`,
      role,
      title: item.title,
      body: item.body,
      footerNote: ctx.footer,
      imageDataUrl: null,
      imageLayout: 'none',
      textAlign: item.align,
    };
  });
}

function normalizeRole(rawRole: string | undefined, index: number, total: number): CarouselSlideRole {
  const normalized = (rawRole || '').trim().toLowerCase();
  if (normalized.includes('judul') || normalized.includes('cover') || normalized.includes('sampul')) return 'Judul';
  if (normalized.includes('masalah') || normalized.includes('tantangan')) return 'Masalah';
  if (normalized.includes('aksi 2') || normalized.includes('luring') || normalized.includes('inklusif')) return 'Aksi 2';
  if (normalized.includes('aksi') || normalized.includes('langkah') || normalized.includes('strategi')) return 'Aksi 1';
  if (normalized.includes('hasil') || normalized.includes('dampak') || normalized.includes('capaian')) return 'Hasil';
  if (normalized.includes('refleksi') || normalized.includes('pelajaran')) return 'Refleksi';
  if (normalized.includes('penutup') || normalized.includes('ajakan') || normalized.includes('cta')) return 'Penutup';

  const plan = ROLE_PLANS[total <= 5 ? 5 : total === 6 ? 6 : 7];
  return plan[index] ?? 'Penutup';
}

function sanitizeSlideArray(
  rawSlides: Array<{ role?: string; title?: string; body?: string; footerNote?: string }>,
  project: StudioProject
): CarouselSlide[] {
  const footer = getAuthorFooter(project);
  const ts = Date.now();
  const valid = rawSlides
    .map((s) => ({
      role: typeof s.role === 'string' ? s.role : '',
      title: typeof s.title === 'string' ? s.title.trim() : '',
      body: typeof s.body === 'string' ? s.body.trim() : '',
      footerNote: typeof s.footerNote === 'string' ? s.footerNote.trim() : '',
    }))
    .filter((s) => s.title.length > 0 || s.body.length > 0)
    .slice(0, 7);

  if (valid.length === 0) return [];

  const total = Math.max(5, Math.min(7, valid.length)) as CarouselSlideCount;
  const mapped: CarouselSlide[] = valid.map((s, idx) => {
    const role = normalizeRole(s.role, idx, total);
    return {
      id: `slide-ai-${ts}-${idx + 1}`,
      role,
      title: clipText(s.title || `Halaman ${idx + 1} · ${role}`, 80),
      body: clipText(s.body || 'Ringkasan praktik baik pembelajaran guru SD/MI.', 280),
      footerNote: s.footerNote || footer,
      imageDataUrl: null,
      imageLayout: 'none',
      textAlign: role === 'Judul' || role === 'Penutup' ? 'center' : 'left',
    };
  });

  // Pad to minimum 5 slides if AI returned fewer than 5
  if (mapped.length < 5) {
    const localDefaults = generateLocalCarouselSlides(project, {
      slideCount: 5,
      sourceMode: 'auto',
    });
    while (mapped.length < 5) {
      const filler = localDefaults[mapped.length];
      if (filler) mapped.push(filler);
      else break;
    }
  }

  return mapped;
}

/**
 * Parses AI output pasted from ChatGPT / Gemini (JSON object/array OR numbered Slide text)
 * into clean 5–7 CarouselSlide items ready to load directly into the Carousel canvas.
 */
export function parseCarouselAiOutputToSlides(
  rawText: string,
  project: StudioProject
): CarouselSlide[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // 1. Try JSON inside fenced block or raw JSON
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonCandidate = fenced ? fenced[1].trim() : trimmed;
  try {
    const parsed = JSON.parse(jsonCandidate) as
      | { slides?: Array<{ role?: string; title?: string; body?: string; footerNote?: string }> }
      | Array<{ role?: string; title?: string; body?: string; footerNote?: string }>;
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.slides) ? parsed.slides : [];
    const slides = sanitizeSlideArray(list, project);
    if (slides.length >= 5) return slides;
  } catch {
    // Fall through to markdown / numbered slide text parser
  }

  // 2. Try parsing numbered slide blocks ("Slide 1:", "Halaman 1:", "1. Judul", etc.)
  const blocks = trimmed
    .split(/(?=(?:^|\n)\s*(?:#{1,3}\s*)?(?:\*\*)?(?:slide|halaman)\s*\d+|\n\s*\d+\.\s+(?:\*\*)?[A-Z])/i)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 8);

  if (blocks.length >= 2) {
    const extracted = blocks.slice(0, 7).map((block) => {
      const lines = block
        .split('\n')
        .map((l) => l.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim())
        .filter(Boolean);
      const firstLine = lines[0] || '';
      const roleMatch = firstLine.match(/(?:slide|halaman)\s*\d+\s*[:\-–—.]?\s*(.*)/i);
      const numMatch = firstLine.match(/^\d+\.\s*(.*)/);
      const headerRemainder = (roleMatch?.[1] || numMatch?.[1] || firstLine).trim();

      let title = headerRemainder;
      const bodyLines: string[] = [];
      let footerNote = '';

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        const titleLine = line.match(/^(?:judul|headline)\s*[:\-]\s*(.+)/i);
        const bodyLine = line.match(/^(?:isi|teks|body|konten)\s*[:\-]\s*(.+)/i);
        const footerLine = line.match(/^(?:footer|catatan kaki)\s*[:\-]\s*(.+)/i);
        if (titleLine) {
          title = titleLine[1].trim();
        } else if (bodyLine) {
          bodyLines.push(bodyLine[1].trim());
        } else if (footerLine) {
          footerNote = footerLine[1].trim();
        } else {
          bodyLines.push(line);
        }
      }

      return {
        role: headerRemainder,
        title: title || headerRemainder,
        body: bodyLines.join(' ').trim() || headerRemainder,
        footerNote,
      };
    });

    const slides = sanitizeSlideArray(extracted, project);
    if (slides.length >= 5) return slides;
  }

  return [];
}
