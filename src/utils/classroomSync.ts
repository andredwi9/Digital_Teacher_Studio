import {
  CLASSROOM_QUIZ_QUESTIONS,
  INITIAL_FLASHCARDS,
  MATCHING_PAIRS,
  WORD_BUILDER_ITEMS,
} from '../data/sampleData';
import type {
  ClassroomToolId,
  FlashcardItem,
  InteractiveClassroomData,
  LearningMediaData,
  MatchingPairItem,
  QuizQuestion,
  WordBuilderItem,
} from '../types/studio';

const INDONESIAN_STOPWORDS = new Set([
  'YANG',
  'DENGAN',
  'UNTUK',
  'DARI',
  'PADA',
  'DALAM',
  'ATAU',
  'SERTA',
  'AGAR',
  'DAPAT',
  'BISA',
  'AKAN',
  'LEBIH',
  'SUDAH',
  'BELUM',
  'SECARA',
  'SEPERTI',
  'KARENA',
  'BAHWA',
  'OLEH',
  'SAAT',
  'TERSEBUT',
  'MENGGUNAKAN',
  'MELALUI',
  'MENJADI',
  'ADALAH',
  'SEBUAH',
  'SEBAGAI',
  'KELAS',
  'MURID',
  'SISWA',
  'GURU',
  'MEDIA',
  'BELAJAR',
  'PEMBELAJARAN',
  'CONTOH',
  'MATERI',
  'TOPIK',
  'MAMPU',
  'TIDAK',
  'HANYA',
  'MASIH',
  'SERING',
  'BANTU',
  'SEKITAR',
  'ANTARA',
]);

function truncate(text: string, maxLen: number): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

export function computeLearningMediaSignature(media: LearningMediaData): string {
  const blockSig = media.templateBlocks
    .map((b) => `${b.section.trim()}:${b.heading.trim()}:${b.body.trim().slice(0, 80)}`)
    .join(';');

  return [
    media.title.trim(),
    media.schoolLevel,
    String(media.grade),
    [...media.focuses].sort().join(','),
    media.subjectTopic.trim(),
    media.learningObjective.trim(),
    media.studentDifficulties.trim(),
    media.mediaType,
    media.classroomStrategy.trim().slice(0, 120),
    media.offlineAlternative.trim().slice(0, 100),
    media.inclusiveAdaptation.trim().slice(0, 100),
    media.pelitaLobarLink.trim().slice(0, 80),
    media.bsanLink.trim().slice(0, 80),
    blockSig,
  ].join('|');
}

export function hasSubstantiveLk1Content(media: LearningMediaData): boolean {
  return (
    media.title.trim().length >= 3 ||
    media.subjectTopic.trim().length >= 3 ||
    media.learningObjective.trim().length >= 8
  );
}

export function recommendClassroomTool(media: LearningMediaData): ClassroomToolId {
  const combined = `${media.title} ${media.subjectTopic} ${media.learningObjective}`.toLowerCase();

  if (media.mediaType === 'Simulasi Visual Numerasi') {
    if (/bangun|persegi|segitiga|lingkaran|ketupat|sudut/.test(combined)) return 'shapes';
    if (/pecahan|pembilang|penyebut|\d+\/\d+/.test(combined)) return 'fractions';
    if (/jumlah|tambah|kurang|kali|hitung|operasi/.test(combined)) return 'counting';
    return 'fractions';
  }
  if (media.mediaType === 'Kartu Baca & Flashcard Digital') return 'flashcards';
  if (media.mediaType === 'Kuis Formatif Digital') return 'quiz';
  if (media.mediaType === 'Lembar Kerja Interaktif') return 'matching';
  if (media.mediaType === 'Cerita Bergambar Kontekstual') return 'wordbuilder';

  if (/pecahan|\d+\/\d+/.test(combined)) return 'fractions';
  if (/bangun datar|persegi|segitiga|lingkaran|belah ketupat/.test(combined)) return 'shapes';
  if (/berhitung|penjumlahan|pengurangan|perkalian/.test(combined)) return 'counting';
  if (media.focuses.includes('Literasi') && !media.focuses.includes('Numerasi')) return 'flashcards';
  return 'whiteboard';
}

function detectHighlightedShape(media: LearningMediaData): string | null {
  const combined = `${media.title} ${media.subjectTopic} ${media.learningObjective}`.toLowerCase();
  if (/persegi panjang/.test(combined)) return 'persegi-panjang';
  if (/belah ketupat|ketupat/.test(combined)) return 'belah-ketupat';
  if (/segitiga/.test(combined)) return 'segitiga';
  if (/lingkaran/.test(combined)) return 'lingkaran';
  if (/persegi/.test(combined)) return 'persegi';
  return null;
}

function extractFractionPreset(media: LearningMediaData) {
  const combined = `${media.title} ${media.subjectTopic} ${media.learningObjective} ${media.templateBlocks
    .map((b) => `${b.heading} ${b.body}`)
    .join(' ')}`;
  const matches = Array.from(combined.matchAll(/\b([1-9])\/([1-9]|1[0-2])\b/g))
    .map((m) => ({
      num: Number(m[1]),
      den: Number(m[2]),
    }))
    .filter((f) => f.den >= 1 && f.den <= 12 && f.num <= f.den);

  const first = matches[0] ?? { num: 1, den: 2 };
  const second = matches[1] ?? (first.den === 4 ? { num: 1, den: 2 } : { num: 1, den: 4 });
  const topicLabel = media.subjectTopic.trim() || media.title.trim() || 'Pecahan Sederhana';

  return {
    numA: first.num,
    denA: first.den,
    numB: second.num,
    denB: second.den,
    storyContext: `Konteks LK 1 (${media.schoolLevel} Kelas ${media.grade}): ${truncate(topicLabel, 110)}.`,
  };
}

function extractCountingPreset(media: LearningMediaData) {
  const combined = `${media.title} ${media.subjectTopic} ${media.learningObjective}`.toLowerCase();
  let op: '+' | '-' | '×' = '+';
  let a = 4;
  let b = 3;

  if (/kali|perkalian/.test(combined) || media.grade >= 4) {
    op = /kurang|pengurangan/.test(combined)
      ? '-'
      : /tambah|jumlah/.test(combined)
      ? '+'
      : '×';
  } else if (/kurang|pengurangan/.test(combined) || media.grade === 3) {
    op = '-';
  }

  if (op === '+') {
    a = media.grade <= 2 ? 4 : 7;
    b = media.grade <= 2 ? 3 : 6;
  } else if (op === '-') {
    a = media.grade <= 2 ? 8 : 12;
    b = media.grade <= 2 ? 3 : 5;
  } else {
    a = media.grade <= 3 ? 3 : 4;
    b = media.grade <= 3 ? 4 : 6;
  }

  const topicLabel = media.subjectTopic.trim() || media.title.trim() || 'Latihan Berhitung';
  return {
    op,
    a,
    b,
    storyContext: `Konteks LK 1 (${media.schoolLevel} Kelas ${media.grade}): ${truncate(topicLabel, 110)}.`,
  };
}

function extractTimerMinutes(media: LearningMediaData): number {
  const matches = Array.from(media.classroomStrategy.matchAll(/(\d{1,2})\s*menit/gi))
    .map((m) => Number(m[1]))
    .filter((n) => n >= 1 && n <= 45);
  if (matches.length === 0) return 5;
  // Prefer the core exploration duration (often the second or largest reasonable step <= 20 min)
  const exploration = matches.find((n) => n >= 5 && n <= 20);
  return exploration ?? Math.min(20, Math.max(1, matches[0]));
}

export function extractKeywordsFromMedia(media: LearningMediaData): WordBuilderItem[] {
  const sources = [
    { text: media.subjectTopic, sourceLabel: 'topik utama LK 1' },
    { text: media.title, sourceLabel: 'judul media LK 1' },
    { text: media.learningObjective, sourceLabel: 'tujuan pembelajaran LK 1' },
    ...media.templateBlocks.map((b) => ({
      text: `${b.heading} ${b.body}`,
      sourceLabel: `bagian "${b.section || 'Aktivitas'}" LK 1`,
    })),
    { text: media.studentDifficulties, sourceLabel: 'fokus kesulitan belajar LK 1' },
  ];

  const topicContext = truncate(media.subjectTopic.trim() || media.title.trim() || 'pembelajaran kelas', 70);
  const picked: WordBuilderItem[] = [];
  const seen = new Set<string>();

  for (const src of sources) {
    const tokens = src.text.match(/[A-Za-z]{4,10}/g) ?? [];
    for (const raw of tokens) {
      const upper = raw.toUpperCase();
      if (INDONESIAN_STOPWORDS.has(upper) || seen.has(upper)) continue;
      seen.add(upper);
      picked.push({
        word: upper,
        hint: `Kosakata kunci dari ${src.sourceLabel} pada materi "${topicContext}" (${media.schoolLevel} Kelas ${media.grade}).`,
      });
      if (picked.length >= 5) break;
    }
    if (picked.length >= 5) break;
  }

  for (const fallback of WORD_BUILDER_ITEMS) {
    if (picked.length >= 5) break;
    if (!seen.has(fallback.word)) {
      seen.add(fallback.word);
      picked.push(fallback);
    }
  }

  return picked;
}

export function deriveClassroomDataFromMedia(media: LearningMediaData): InteractiveClassroomData {
  const signature = computeLearningMediaSignature(media);
  const now = new Date().toISOString();

  if (!hasSubstantiveLk1Content(media)) {
    return {
      syncedFromSignature: signature,
      syncedAt: now,
      syncSource: 'default',
      recommendedTool: 'whiteboard',
      lessonSummary: 'Isi Formulir LK 1 di Learning Media Studio agar aktivitas PID otomatis menyesuaikan materi kelas Anda.',
      whiteboardPrompt: 'Tuliskan pertanyaan pemantik atau tujuan belajar di papan ini.',
      flashcards: INITIAL_FLASHCARDS,
      matchingPairs: MATCHING_PAIRS,
      wordBuilderItems: WORD_BUILDER_ITEMS,
      quizQuestions: CLASSROOM_QUIZ_QUESTIONS,
      countingPreset: {
        op: '+',
        a: 4,
        b: 3,
        storyContext: 'Latihan berhitung visual dengan balok konkret.',
      },
      fractionPreset: {
        numA: 1,
        denA: 2,
        numB: 1,
        denB: 4,
        storyContext: 'Bandingkan dua pecahan menggunakan diagram lingkaran dan batang.',
      },
      highlightedShapeId: null,
      timerDefaultMinutes: 5,
    };
  }

  const title = media.title.trim() || media.subjectTopic.trim();
  const topic = media.subjectTopic.trim() || title;
  const focusLabel = media.focuses.join(' · ') || 'Pembelajaran';
  const primaryFocus = media.focuses[0] || 'Materi LK 1';
  const objective =
    media.learningObjective.trim() ||
    `Memahami konsep inti ${topic} sesuai jenjang ${media.schoolLevel} Kelas ${media.grade}.`;
  const difficulty =
    media.studentDifficulties.trim() ||
    `Miskonsepsi umum murid saat mempelajari ${topic} tanpa contoh visual konkret.`;
  const strategy =
    media.classroomStrategy.trim() ||
    `Eksplorasi bersama di Papan Interaktif Digital (PID) menggunakan ${media.mediaType}.`;
  const offlineAlt =
    media.offlineAlternative.trim() ||
    'Gunakan kartu cetak, benda konkret di sekitar kelas, dan papan tulis manual.';
  const inclusiveNote =
    media.inclusiveAdaptation.trim() ||
    'Gunakan huruf besar kontras tinggi, instruksi bertahap, dan pendampingan teman sebaya.';

  // 1. Flashcards derived directly from LK 1
  const flashcards: FlashcardItem[] = [
    {
      id: 'lk1-fc-1',
      front: `Topik Utama: ${truncate(title, 65)}`,
      back: truncate(objective, 190),
      category: `${media.schoolLevel} Kls ${media.grade} · ${primaryFocus}`,
    },
    {
      id: 'lk1-fc-2',
      front: `Konsep Kunci: ${truncate(topic, 65)}`,
      back: `Fokus penguatan ${focusLabel} dengan media ${media.mediaType}.`,
      category: primaryFocus,
    },
    {
      id: 'lk1-fc-3',
      front: 'Tantangan yang Perlu Diperhatikan Murid',
      back: truncate(difficulty, 190),
      category: 'Pemahaman Konsep',
    },
  ];

  const substantiveBlocks = media.templateBlocks.filter(
    (b) => b.body.trim().length > 0 || (b.heading.trim().length > 0 && b.teacherNote.trim().length > 0)
  );

  substantiveBlocks
    .slice(0, 3)
    .forEach((blk, idx) => {
      flashcards.push({
        id: `lk1-fc-blk-${idx + 1}`,
        front: `${blk.section || `Tahap ${idx + 1}`}: ${truncate(blk.heading || topic, 60)}`,
        back: truncate(blk.body || blk.teacherNote || objective, 190),
        category: blk.section || 'Aktivitas LK 1',
      });
    });

  if (media.pelitaLobarLink.trim()) {
    flashcards.push({
      id: 'lk1-fc-pelita',
      front: 'Konteks PELITA LOBAR',
      back: truncate(media.pelitaLobarLink, 190),
      category: 'PELITA LOBAR',
    });
  }

  // 2. Matching Pairs derived from LK 1 (5 pairs)
  const firstSubstantiveBlock = substantiveBlocks[0];
  const matchingPairs: MatchingPairItem[] = [
    {
      id: 'lk1-m1',
      left: truncate(topic, 42),
      right: truncate(objective, 88),
    },
    {
      id: 'lk1-m2',
      left: `Media: ${truncate(media.mediaType, 34)}`,
      right: truncate(strategy, 88),
    },
    {
      id: 'lk1-m3',
      left: 'Alternatif Luring Kelas',
      right: truncate(offlineAlt, 88),
    },
    {
      id: 'lk1-m4',
      left: 'Penyesuaian Inklusif',
      right: truncate(inclusiveNote, 88),
    },
    {
      id: 'lk1-m5',
      left: firstSubstantiveBlock?.heading.trim()
        ? truncate(firstSubstantiveBlock.heading, 42)
        : `Fokus ${focusLabel}`,
      right: firstSubstantiveBlock?.body.trim()
        ? truncate(firstSubstantiveBlock.body, 88)
        : truncate(media.bsanLink || media.pelitaLobarLink || difficulty, 88),
    },
  ];

  // 3. Word Builder items extracted from LK 1 keywords
  const wordBuilderItems = extractKeywordsFromMedia(media);

  // 4. Quiz questions derived from LK 1
  const block0 = media.templateBlocks.find((b) => b.heading.trim() && b.body.trim());
  const otherMediaTypes = [
    'Slide Interaktif PID',
    'Kartu Baca & Flashcard Digital',
    'Simulasi Visual Numerasi',
    'Kuis Formatif Digital',
    'Cerita Bergambar Kontekstual',
  ].filter((t) => t !== media.mediaType);

  const quizQuestions: QuizQuestion[] = [
    {
      id: 'lk1-q1',
      question: `Apa tujuan utama yang kita pelajari pada sesi "${truncate(title, 70)}" di ${media.schoolLevel} Kelas ${media.grade}?`,
      options: [
        truncate(objective, 110),
        'Menghafal catatan panjang tanpa mencoba contoh nyata di kelas',
        'Menyalin tulisan dari papan tanpa berdiskusi bersama teman',
        'Mengerjakan soal tanpa memahami makna konsep dasarnya',
      ],
      correctIndex: 0,
      explanation: `Sesuai rancangan LK 1, target belajar kita adalah: ${truncate(objective, 150)}`,
    },
    {
      id: 'lk1-q2',
      question: `Pada materi "${truncate(topic, 65)}", hal apa yang paling perlu kita cermati bersama agar tidak keliru?`,
      options: [
        'Menjawab secepat mungkin tanpa memeriksa kembali',
        truncate(difficulty, 110),
        'Mengabaikan petunjuk visual dan gambar contoh di papan',
        'Hanya menunggu jawaban dari satu teman saja',
      ],
      correctIndex: 1,
      explanation: `Memahami tantangan belajar membantu kita berlatih lebih teliti: ${truncate(difficulty, 150)}`,
    },
    {
      id: 'lk1-q3',
      question: `Saat listrik padam atau tanpa koneksi internet, cara mana yang tetap dapat digunakan untuk belajar "${truncate(topic, 55)}"?`,
      options: [
        'Menghentikan seluruh kegiatan belajar hingga besok',
        'Hanya membaca angka atau huruf tanpa alat bantu apa pun',
        truncate(offlineAlt, 110),
        'Tidak perlu berdiskusi dengan teman sebangku',
      ],
      correctIndex: 2,
      explanation: `Alternatif luring dari LK 1 memastikan semua murid tetap bisa belajar aktif: ${truncate(offlineAlt, 150)}`,
    },
    {
      id: 'lk1-q4',
      question: block0
        ? `Pada langkah "${truncate(block0.section || 'Aktivitas', 30)} — ${truncate(block0.heading, 60)}", apa yang kita lakukan bersama?`
        : `Jenis media apa yang dirancang pada LK 1 untuk mendukung fokus ${focusLabel}?`,
      options: block0
        ? [
            'Langsung menutup buku sebelum mencoba aktivitasnya',
            'Bekerja sendiri tanpa saling menghargai pendapat teman',
            'Melewati tahap eksplorasi di kelas',
            truncate(block0.body, 110),
          ]
        : [
            otherMediaTypes[0] ?? 'Catatan Teks Saja',
            otherMediaTypes[1] ?? 'Latihan Hafalan',
            otherMediaTypes[2] ?? 'Tugas Tanpa Contoh',
            media.mediaType,
          ],
      correctIndex: 3,
      explanation: block0
        ? `Langkah ini membantu murid aktif mencoba: ${truncate(block0.body, 150)}`
        : `Media "${media.mediaType}" dipilih pada LK 1 untuk memperkuat ${focusLabel} secara konkret dan aman bagi murid.`,
    },
  ];

  const firstFilledBlock = media.templateBlocks.find((b) => b.body.trim().length > 0);
  const whiteboardPrompt = firstFilledBlock
    ? `${firstFilledBlock.heading.trim() || topic}: ${truncate(firstFilledBlock.body, 150)}`
    : `${truncate(topic, 70)} — ${truncate(objective, 130)}`;

  return {
    syncedFromSignature: signature,
    syncedAt: now,
    syncSource: 'lk1-local',
    recommendedTool: recommendClassroomTool(media),
    lessonSummary: `${media.schoolLevel} Kelas ${media.grade} · ${focusLabel} · ${media.mediaType}`,
    whiteboardPrompt,
    flashcards,
    matchingPairs,
    wordBuilderItems,
    quizQuestions,
    countingPreset: extractCountingPreset(media),
    fractionPreset: extractFractionPreset(media),
    highlightedShapeId: detectHighlightedShape(media),
    timerDefaultMinutes: extractTimerMinutes(media),
  };
}

export function isClassroomOutOfSync(
  media: LearningMediaData,
  classroom?: InteractiveClassroomData
): boolean {
  if (!classroom) return true;
  return classroom.syncedFromSignature !== computeLearningMediaSignature(media);
}

export interface AiClassroomSyncPayload {
  whiteboardPrompt?: string;
  countingContext?: string;
  fractionContext?: string;
  flashcards?: Array<{ front: string; back: string; category?: string }>;
  matchingPairs?: Array<{ left: string; right: string }>;
  wordBuilderItems?: Array<{ word: string; hint: string }>;
  quizQuestions?: Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

export function mergeAiClassroomPayload(
  media: LearningMediaData,
  payload: AiClassroomSyncPayload
): InteractiveClassroomData {
  const base = deriveClassroomDataFromMedia(media);
  const primaryFocus = media.focuses[0] || 'Materi LK 1';

  const validFlashcards: FlashcardItem[] = Array.isArray(payload.flashcards)
    ? payload.flashcards
        .filter((f) => f && f.front?.trim() && f.back?.trim())
        .slice(0, 8)
        .map((f, idx) => ({
          id: `ai-fc-${idx + 1}`,
          front: f.front.trim(),
          back: f.back.trim(),
          category: (f.category || primaryFocus).trim(),
        }))
    : [];

  const validMatching: MatchingPairItem[] = Array.isArray(payload.matchingPairs)
    ? payload.matchingPairs
        .filter((m) => m && m.left?.trim() && m.right?.trim())
        .slice(0, 6)
        .map((m, idx) => ({
          id: `ai-m-${idx + 1}`,
          left: m.left.trim(),
          right: m.right.trim(),
        }))
    : [];

  const validWords: WordBuilderItem[] = Array.isArray(payload.wordBuilderItems)
    ? payload.wordBuilderItems
        .map((w) => ({
          word: String(w?.word ?? '')
            .toUpperCase()
            .replace(/[^A-Z]/g, ''),
          hint: String(w?.hint ?? '').trim(),
        }))
        .filter((w) => w.word.length >= 3 && w.word.length <= 12 && w.hint.length >= 4)
        .slice(0, 6)
    : [];

  const validQuiz: QuizQuestion[] = Array.isArray(payload.quizQuestions)
    ? payload.quizQuestions
        .filter(
          (q) =>
            q &&
            typeof q.question === 'string' &&
            q.question.trim().length > 0 &&
            Array.isArray(q.options) &&
            q.options.length >= 2
        )
        .slice(0, 6)
        .map((q, idx) => {
          const opts = q.options.slice(0, 4).map((o) => String(o).trim());
          const safeIndex =
            Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < opts.length
              ? q.correctIndex
              : 0;
          return {
            id: `ai-q-${idx + 1}`,
            question: q.question.trim(),
            options: opts,
            correctIndex: safeIndex,
            explanation: String(q.explanation ?? 'Diskusikan jawaban ini bersama guru dan teman di kelas.').trim(),
          };
        })
    : [];

  return {
    ...base,
    syncedAt: new Date().toISOString(),
    syncSource: 'lk1-ai',
    whiteboardPrompt: payload.whiteboardPrompt?.trim() || base.whiteboardPrompt,
    flashcards: validFlashcards.length >= 3 ? validFlashcards : base.flashcards,
    matchingPairs: validMatching.length >= 3 ? validMatching : base.matchingPairs,
    wordBuilderItems: validWords.length >= 3 ? validWords : base.wordBuilderItems,
    quizQuestions: validQuiz.length >= 2 ? validQuiz : base.quizQuestions,
    countingPreset: {
      ...base.countingPreset,
      storyContext: payload.countingContext?.trim() || base.countingPreset.storyContext,
    },
    fractionPreset: {
      ...base.fractionPreset,
      storyContext: payload.fractionContext?.trim() || base.fractionPreset.storyContext,
    },
  };
}
