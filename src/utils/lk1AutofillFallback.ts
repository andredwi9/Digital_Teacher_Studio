import type { LearningMediaData, MediaTemplateBlock } from '../types/studio';

export interface Lk1AutofillFields {
  classroomStrategy: string;
  offlineAlternative: string;
  inclusiveAdaptation: string;
  pelitaLobarLink: string;
  bsanLink: string;
}

export interface SafeJsonResult<T> {
  ok: boolean;
  status: number;
  isJson: boolean;
  data: T | null;
  rawText: string;
}

const DEFAULT_PLACEHOLDER_HEADINGS = new Set([
  'pertanyaan awal di kelas',
  'eksplorasi bersama murid',
  'kesimpulan & umpan balik',
  'judul aktivitas baru',
]);

/**
 * Checks whether templateBlocks are still empty or untouched default placeholders
 * so auto-fill can safely populate them from LK 1 without overwriting teacher edits.
 */
export function isDefaultOrEmptyTemplateBlocks(blocks: MediaTemplateBlock[]): boolean {
  if (!Array.isArray(blocks) || blocks.length === 0) return true;
  return blocks.every((blk) => {
    const bodyEmpty = !blk.body.trim();
    const noteEmpty = !blk.teacherNote.trim();
    const headingNorm = blk.heading.trim().toLowerCase();
    const isPlaceholderHeading = !headingNorm || DEFAULT_PLACEHOLDER_HEADINGS.has(headingNorm);
    return bodyEmpty && noteEmpty && isPlaceholderHeading;
  });
}

/**
 * Safely reads a Fetch Response without throwing SyntaxError on HTML/plain-text
 * error pages (such as "The page could not be found" on static or proxy hosts).
 */
export async function safeParseJsonResponse<T>(
  response: Response
): Promise<SafeJsonResult<T>> {
  const rawText = await response.text();
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: response.ok,
      status: response.status,
      isJson: false,
      data: null,
      rawText,
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as T;
    const isObjectLike = parsed !== null && typeof parsed === 'object';
    return {
      ok: response.ok,
      status: response.status,
      isJson: isObjectLike,
      data: isObjectLike ? parsed : null,
      rawText,
    };
  } catch {
    return {
      ok: response.ok,
      status: response.status,
      isJson: false,
      data: null,
      rawText,
    };
  }
}

/**
 * Deterministic, local-first pedagogical generator for LK 1 Bagian B.
 * Used cleanly whenever the online Gemini backend is unreachable (offline PWA,
 * static GitHub Pages / shared preview, or temporary API quota limit).
 */
export function generateLocalLk1Autofill(
  media: Pick<
    LearningMediaData,
    | 'title'
    | 'schoolLevel'
    | 'grade'
    | 'focuses'
    | 'subjectTopic'
    | 'learningObjective'
    | 'studentDifficulties'
    | 'mediaType'
  >
): Lk1AutofillFields {
  const title = media.title.trim() || media.subjectTopic.trim() || 'Media Pembelajaran Kelas';
  const topic = media.subjectTopic.trim() || title;
  const objective =
    media.learningObjective.trim() ||
    `memahami konsep inti ${topic} melalui pengalaman belajar aktif`;
  const difficulty = media.studentDifficulties.trim();
  const isLowerGrade = media.grade <= 3;
  const hasLiteracy = media.focuses.includes('Literasi');
  const hasNumeracy = media.focuses.includes('Numerasi');
  const hasCharacter = media.focuses.includes('Karakter');
  const focusText = media.focuses.length > 0 ? media.focuses.join(', ') : 'Literasi dan Numerasi';

  const mediaSpecificStep =
    media.mediaType === 'Simulasi Visual Numerasi'
      ? 'Murid bergantian maju menggeser dan membandingkan model visual di layar PID lalu menuliskan alasannya di papan.'
      : media.mediaType === 'Kartu Baca & Flashcard Digital'
      ? 'Murid menebak konsep pada kartu secara berpasangan selama 10 detik sebelum membuka jawaban bersama di PID.'
      : media.mediaType === 'Kuis Formatif Digital'
      ? 'Kelompok murid mendiskusikan pilihan jawaban terlebih dahulu, lalu perwakilan mengetuk jawaban di layar PID disertai pembahasan langsung.'
      : media.mediaType === 'Cerita Bergambar Kontekstual'
      ? 'Guru membacakan cerita bersama murid, menjeda pada bagian penting untuk prediksi alur, lalu meminta murid menceritakan kembali dengan bahasanya sendiri.'
      : media.mediaType === 'Lembar Kerja Interaktif'
      ? 'Murid mengamati contoh langkah pada PID lalu menyelesaikan latihan terpandu secara berkelompok sebelum menyamakan hasil bersama.'
      : 'Murid mengeksplorasi tahapan slide interaktif di layar PID secara bergantian menggunakan pengacak nomor absen agar partisipasi merata.';

  const classroomStrategy = [
    `1) Apersepsi (5 menit): Tampilkan pemantik visual "${title}" di Papan Interaktif Digital (PID) dan hubungkan topik ${topic} dengan pengalaman sehari-hari murid ${media.schoolLevel} Kelas ${media.grade}.`,
    `2) Eksplorasi Inti (15–20 menit): ${mediaSpecificStep} Fokuskan pendampingan untuk mencapai tujuan: ${objective}`,
    `3) Refleksi & Penguatan (5–10 menit): Ajak murid menyimpulkan temuan kunci bersama kelas dan melakukan cek pemahaman secara nyaman.`,
  ].join(' ');

  const offlineTools = hasNumeracy
    ? 'kartu potong kertas lipat/karton berwarna, sedotan atau biji-bijian sebagai alat hitung konkret, serta LKPD cetak A4'
    : hasLiteracy
    ? 'kartu kata dan kartu cerita cetak dari kertas manila, papan tulis kapur/spidol, serta LKPD cetak A4'
    : 'kartu skenario cetak, papan tulis manual, benda konkret di sekitar kelas, serta LKPD cetak A4';

  const offlineAlternative = `Apabila listrik padam atau internet tidak tersedia, pembelajaran "${title}" tetap berjalan menggunakan ${offlineTools}. Murid bekerja dalam kelompok kecil (3–4 anak) mengikuti urutan aktivitas yang sama seperti pada versi digital sehingga tujuan belajar ${topic} tetap tercapai penuh.`;

  const gradeSupport = isLowerGrade
    ? 'instruksi pendek satu langkah per waktu disertai pembacaan lantang oleh guru dan ikon visual besar'
    : 'tahapan kerja berjenjang (panduan contoh sebelum latihan mandiri) serta pilihan cara menjawab lisan, tulisan singkat, atau gambar';

  const difficultySupport = difficulty
    ? ` Khusus untuk mengatasi kesulitan belajar yang teridentifikasi (${difficulty}), sediakan contoh konkret bertahap dan pendampingan teman sebaya.`
    : ' Sediakan pendampingan teman sebaya (tutor sebaya) dan waktu respons tambahan bagi murid yang membutuhkan.';

  const inclusiveAdaptation = `Gunakan ukuran huruf besar dengan kontras tinggi pada layar PID maupun LKPD cetak, serta terapkan ${gradeSupport}.${difficultySupport}`;

  const pelitaFocus =
    hasLiteracy && hasNumeracy
      ? 'penguatan literasi membaca pemahaman sekaligus numerasi berbasis masalah nyata'
      : hasNumeracy
      ? 'penguatan numerasi konkret berbasis konteks keseharian murid'
      : hasLiteracy
      ? 'penguatan literasi membaca, kosakata, dan kemampuan menjelaskan gagasan secara runtut'
      : 'penguatan karakter positif melalui aktivitas belajar bermakna';

  const pelitaLobarLink = `Media "${title}" mendukung gerakan PELITA LOBAR Kabupaten Lombok Barat melalui ${pelitaFocus} (${focusText}) untuk jenjang ${media.schoolLevel} Kelas ${media.grade} dengan mengangkat contoh benda, cerita, dan situasi keseharian yang akrab bagi murid di lingkungan sekitar.`;

  const characterNote = hasCharacter
    ? ' serta pembiasaan sikap saling menghargai, antre bergiliran, dan kerja sama kelompok'
    : ' serta memastikan giliran maju ke PID merata bagi murid perempuan maupun laki-laki';

  const bsanLink = `Mendukung prinsip BSAN (Belajar Aman dan Nyaman) dengan menciptakan suasana kelas bebas ejekan, memberi umpan balik positif yang menghargai usaha murid saat menjawab keliru${characterNote}. Seluruh aktivitas dan dokumentasi tidak menampilkan data pribadi murid (tanpa nama lengkap, NISN, atau foto wajah tanpa izin).`;

  return {
    classroomStrategy,
    offlineAlternative,
    inclusiveAdaptation,
    pelitaLobarLink,
    bsanLink,
  };
}

/**
 * Generates 4 structured, editable MediaTemplateBlocks aligned with LK 1 Bagian A & B
 * and tailored to the selected templateName ('Aktivitas Terbimbing', 'Eksplorasi PID', 'Kartu Belajar').
 */
export function generateLocalTemplateBlocks(
  media: Pick<
    LearningMediaData,
    | 'title'
    | 'schoolLevel'
    | 'grade'
    | 'focuses'
    | 'subjectTopic'
    | 'learningObjective'
    | 'studentDifficulties'
    | 'mediaType'
    | 'classroomStrategy'
    | 'offlineAlternative'
    | 'inclusiveAdaptation'
    | 'pelitaLobarLink'
    | 'bsanLink'
    | 'templateName'
  >
): MediaTemplateBlock[] {
  const title = media.title.trim() || media.subjectTopic.trim() || 'Media Pembelajaran Kelas';
  const topic = media.subjectTopic.trim() || title;
  const objective =
    media.learningObjective.trim() ||
    `Murid ${media.schoolLevel} Kelas ${media.grade} memahami konsep inti ${topic} melalui contoh nyata.`;
  const difficulty = media.studentDifficulties.trim();
  const offlineHint =
    media.offlineAlternative.trim() ||
    'Gunakan kartu cetak, papan tulis kelas, atau benda konkret di sekitar sekolah bila tanpa listrik/internet.';
  const inclusiveHint =
    media.inclusiveAdaptation.trim() ||
    'Gunakan huruf besar kontras tinggi, instruksi bertahap, serta berikan pilihan menjawab lisan, tulisan, atau gambar.';
  const bsanHint =
    media.bsanLink.trim() ||
    'Ciptakan suasana kelas aman dan nyaman (BSAN): hargai setiap usaha murid tanpa mengejek kesalahan.';
  const pelitaHint =
    media.pelitaLobarLink.trim() ||
    `Hubungkan ${topic} dengan pengalaman sehari-hari murid di lingkungan Lombok Barat (PELITA LOBAR).`;

  const ts = Date.now();

  if (media.templateName === 'Eksplorasi PID') {
    return [
      {
        id: `blk-auto-${ts}-1`,
        section: 'Layar 1 · Pemantik PID',
        heading: `Amati & Tebak: ${title}`,
        body: `Tampilkan contoh nyata tentang ${topic} di layar PID. Ajak murid ${media.schoolLevel} Kelas ${media.grade} menjawab: "Apa yang kalian lihat pada contoh ini dan di mana pernah menjumpainya di sekitar kita?"`,
        teacherNote: `Tujuan: ${objective} · ${pelitaHint}`,
      },
      {
        id: `blk-auto-${ts}-2`,
        section: 'Layar 2 · Sentuh & Uji di PID',
        heading: `Eksplorasi Langsung ${topic}`,
        body: `Undang 2–3 perwakilan murid maju secara bergiliran menyentuh dan menguji media "${title}" (${media.mediaType}) di layar PID sambil menjelaskan alasan pilihannya kepada teman sekelas.${
          difficulty ? ` Fokuskan pengamatan untuk meluruskan kendala: ${difficulty}` : ''
        }`,
        teacherNote: `Inklusif: ${inclusiveHint}`,
      },
      {
        id: `blk-auto-${ts}-3`,
        section: 'Layar 3 · Tantangan Kelompok',
        heading: `Diskusi & Bukti Konsep ${topic}`,
        body: `Dalam kelompok kecil (3–4 murid), selesaikan tantangan latihan ${topic} lalu bandingkan hasil kerja kelompok di depan layar PID atau pada lembar LKPD luring.`,
        teacherNote: `Alternatif luring: ${offlineHint}`,
      },
      {
        id: `blk-auto-${ts}-4`,
        section: 'Layar 4 · Refleksi BSAN',
        heading: `Kesimpulan Bersama & Cek Pemahaman`,
        body: `Ajak murid merangkum 1 hal baru yang mereka pahami tentang ${topic} hari ini dan menandai rasa percaya diri belajar secara aman tanpa menyebut nama pribadi.`,
        teacherNote: `Prinsip BSAN: ${bsanHint}`,
      },
    ];
  }

  if (media.templateName === 'Kartu Belajar') {
    return [
      {
        id: `blk-auto-${ts}-1`,
        section: 'Kartu 1 · Pengenalan',
        heading: `Mengenal Konsep Inti: ${topic}`,
        body: `Sisi Depan: Apa arti dan contoh sederhana dari ${topic} dalam kehidupan sehari-hari?\nSisi Belakang: ${objective}`,
        teacherNote: `Gunakan kartu di layar PID atau cetak pada kertas manila. ${pelitaHint}`,
      },
      {
        id: `blk-auto-${ts}-2`,
        section: 'Kartu 2 · Contoh Kontekstual',
        heading: `Cermati Contoh Nyata ${title}`,
        body: `Sisi Depan: Amati contoh kasus ${topic} dari lingkungan sekolah atau rumah di sekitar kita.\nSisi Belakang: Jelaskan langkah demi langkah cara memahami contoh tersebut dengan bahasa sederhana murid ${media.schoolLevel} Kelas ${media.grade}.`,
        teacherNote: difficulty
          ? `Antisipasi kesulitan murid: ${difficulty}`
          : `Penyesuaian inklusif: ${inclusiveHint}`,
      },
      {
        id: `blk-auto-${ts}-3`,
        section: 'Kartu 3 · Latihan Berpasangan',
        heading: `Tantangan Tebak Cepat ${topic}`,
        body: `Sisi Depan: Diskusikan bersama teman sebangku selama 10 detik untuk menjawab tantangan "${title}".\nSisi Belakang: Cocokkan jawaban kalian lalu ceritakan alasan pemilihan jawaban secara bergantian.`,
        teacherNote: `Versi luring: ${offlineHint}`,
      },
      {
        id: `blk-auto-${ts}-4`,
        section: 'Kartu 4 · Refleksi & Apresiasi',
        heading: `Pesan Kunci & Refleksi Murid`,
        body: `Sisi Depan: Satu hal penting apa yang paling kamu ingat dari pelajaran ${topic} hari ini?\nSisi Belakang: Semua usaha belajar layak diapresiasi; terus berlatih bersama teman dengan saling menghargai.`,
        teacherNote: `Prinsip BSAN: ${bsanHint}`,
      },
    ];
  }

  // Default: 'Aktivitas Terbimbing'
  return [
    {
      id: `blk-auto-${ts}-1`,
      section: 'Pemantik',
      heading: `Pengantar Kontekstual: ${title}`,
      body: `Hubungkan topik ${topic} dengan pengalaman sehari-hari murid ${media.schoolLevel} Kelas ${media.grade}. Tanyakan apa yang sudah murid ketahui tentang ${topic} sebelum memulai eksplorasi.`,
      teacherNote: `Kaitan PELITA LOBAR: ${pelitaHint}`,
    },
    {
      id: `blk-auto-${ts}-2`,
      section: 'Eksplorasi Terbimbing',
      heading: `Praktik Inti ${topic} (${media.mediaType})`,
      body: `Bimbing murid mengeksplorasi ${topic} langkah demi langkah untuk mencapai tujuan: ${objective}${
        difficulty ? ` Berikan contoh konkret bertahap guna membantu kesulitan murid (${difficulty}).` : ''
      }`,
      teacherNote: `Penyesuaian inklusif: ${inclusiveHint}`,
    },
    {
      id: `blk-auto-${ts}-3`,
      section: 'Latihan & Kolaborasi',
      heading: `Tantangan Kelompok & Praktik Luring ${topic}`,
      body: `Murid bekerja berpasangan atau berkelompok kecil menyelesaikan latihan, permainan edukatif, atau lembar kerja ${title} lalu menjelaskan temuan dengan bahasanya sendiri.`,
      teacherNote: `Alternatif luring: ${offlineHint}`,
    },
    {
      id: `blk-auto-${ts}-4`,
      section: 'Refleksi',
      heading: `Rangkuman Kelas & Cek Pemahaman BSAN`,
      body: `Simpulkan gagasan utama ${topic} bersama seluruh kelas dan lakukan cek pemahaman secara nyaman agar guru mengetahui murid yang masih butuh pendampingan.`,
      teacherNote: `Prinsip BSAN: ${bsanHint}`,
    },
  ];
}

