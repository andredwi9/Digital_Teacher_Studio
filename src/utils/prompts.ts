import type { ArticleData, LearningMediaData } from '../types/studio';

export type MediaPromptMode = 'mini-app-canvas' | 'lesson-draft';

export function buildRtcfMediaPrompt(
  media: LearningMediaData,
  mode: MediaPromptMode = 'mini-app-canvas'
): string {
  const focuses = media.focuses.length > 0 ? media.focuses.join(', ') : 'Literasi/Numerasi/Karakter';
  const title = media.title.trim() || '(Belum diisi)';
  const topic = media.subjectTopic.trim() || '(Belum diisi)';
  const objective = media.learningObjective.trim() || '(Belum diisi)';
  const difficulties = media.studentDifficulties.trim() || '(Belum diisi)';
  const strategy = media.classroomStrategy.trim() || '(Belum diisi)';
  const offlineAlt = media.offlineAlternative.trim() || '(Belum diisi)';
  const inclusive = media.inclusiveAdaptation.trim() || '(Belum diisi)';
  const pelita =
    media.pelitaLobarLink.trim() ||
    'Disesuaikan dengan penguatan literasi/numerasi kontekstual PELITA LOBAR';
  const bsan =
    media.bsanLink.trim() ||
    'Mengintegrasikan prinsip Belajar Aman dan Nyaman (BSAN) yang ramah anak';

  if (mode === 'mini-app-canvas') {
    return [
      '=== PROMPT R-T-C-F — MINI APP PEMBELAJARAN INTERAKTIF (GEMINI CANVAS / CHATGPT) ===',
      '',
      '1. ROLE (Peran):',
      `Bertindaklah sebagai Senior Educational Technology Developer, desainer UI/UX ramah anak, dan guru ${media.schoolLevel} kelas ${media.grade} berpengalaman di Kabupaten Lombok Barat.`,
      '',
      '2. TASK (Tugas Utama — Buat Mini App Siap Jalan di Canvas):',
      `Bangun 1 MINI APP pembelajaran interaktif lengkap dan langsung dapat dimainkan di Gemini Canvas atau ChatGPT Canvas untuk media "${media.mediaType}" berjudul "${title}" pada topik "${topic}" (Fokus: ${focuses}).`,
      'Mini App WAJIB memiliki fitur nyata berikut:',
      'a) Layar Pembuka Ramah Anak: Judul jelas, tujuan belajar singkat, dan tombol "Mulai Belajar" besar yang nyaman disentuh di Papan Interaktif Digital (PID), tablet, maupun ponsel.',
      'b) Area Eksplorasi Visual Interaktif: Simulasi/manipulatif visual konkret (menggunakan SVG/Canvas/HTML interaktif) yang langsung membantu murid mengatasi kesulitan belajar yang disebutkan pada konteks.',
      'c) Aktivitas Latihan & Permainan (minimal 5 tantangan bertahap): Ada tombol pilih/geser/cocokkan, skor penyemangat, dan umpan balik positif serta penjelasan ramah anak (tanpa suara/pesan yang mempermalukan kesalahan).',
      'd) Panel "Panduan Guru & Mode Luring": Tombol khusus guru di sudut atas yang menampilkan strategi penggunaan di kelas, alternatif luring tanpa internet, dan catatan inklusif.',
      'e) Kontrol Aksesibilitas Inklusif di Layar: Tombol ubah ukuran huruf (Normal/Besar), mode kontras tinggi, tombol ulangi, dan ukuran tombol sentuh minimal 48px.',
      '',
      '3. CONTEXT (Rancangan LK 1 Guru):',
      `- Jenjang & Kelas: ${media.schoolLevel} Kelas ${media.grade}`,
      `- Fokus Penguatan: ${focuses}`,
      `- Jenis Media: ${media.mediaType}`,
      `- Tujuan Pembelajaran: ${objective}`,
      `- Kesulitan Belajar Murid: ${difficulties}`,
      `- Strategi Penggunaan di Kelas: ${strategy}`,
      `- Alternatif Pembelajaran Luring: ${offlineAlt}`,
      `- Penyesuaian Pembelajaran Inklusif: ${inclusive}`,
      `- Kaitan PELITA LOBAR: ${pelita}`,
      `- Kaitan BSAN: ${bsan}`,
      '',
      '4. FORMAT KELUARAN (SIAP GEMINI CANVAS / CHATGPT CANVAS & LURING):',
      '- Keluarkan SATU berkas HTML lengkap dan mandiri (<!DOCTYPE html> dengan CSS dan JavaScript inline di dalam satu file) agar langsung merender di pratinjau Gemini Canvas / ChatGPT Canvas dan dapat diunduh sebagai file .html untuk dipakai luring di kelas tanpa internet.',
      '- Jangan gunakan gambar eksternal yang rawan rusak; gunakan ilustrasi SVG inline buatan sendiri yang rapi dan kontekstual dengan keseharian di Lombok Barat.',
      '- Desain bersih, modern, kontras tinggi (palet Navy #102C58, Biru #2563EB, Kuning Aksen #F5B82E, latar terang #F8FAFC), responsif untuk layar PID (16:9), laptop, dan smartphone.',
      '- KEAMANAN & PERLINDUNGAN ANAK: Dilarang meminta data pribadi murid (nama lengkap, NISN, nomor HP, email, lokasi, atau akses kamera), dan dilarang mengarang data statistik atau kutipan palsu.',
    ].join('\n');
  }

  return [
    '=== PROMPT R-T-C-F — DRAF KONTEN MEDIA PEMBELAJARAN (LK 1) ===',
    '',
    '1. ROLE (Peran):',
    `Bertindaklah sebagai perancang media pembelajaran ${media.schoolLevel} kelas ${media.grade} dan spesialis pedagogi inklusif untuk guru SD/MI Kabupaten Lombok Barat.`,
    '',
    '2. TASK (Tugas):',
    `Bantu saya menyusun draf isi media pembelajaran berupa "${media.mediaType}" dengan judul "${title}" untuk materi "${topic}" (Fokus: ${focuses}).`,
    'Susun bagian: (a) Pemantik visual singkat, (b) Penjelasan konsep bertahap dengan bahasa sederhana sesuai usia murid, (c) 3 aktivitas interaktif di Papan Interaktif Digital (PID), (d) 3 soal latihan formatif beserta umpan balik positif, dan (e) Panduan alternatif luring tanpa internet.',
    '',
    '3. CONTEXT (Konteks Kelas & LK 1):',
    `- Jenjang & Kelas: ${media.schoolLevel} Kelas ${media.grade}`,
    `- Tujuan Pembelajaran: ${objective}`,
    `- Kesulitan Belajar Murid: ${difficulties}`,
    `- Strategi Penggunaan di Kelas: ${strategy}`,
    `- Alternatif Pembelajaran Luring: ${offlineAlt}`,
    `- Penyesuaian Pembelajaran Inklusif: ${inclusive}`,
    `- Kaitan PELITA LOBAR: ${pelita}`,
    `- Kaitan BSAN: ${bsan}`,
    '',
    '4. FORMAT & BATASAN KEAMANAN:',
    '- Gunakan bahasa Indonesia yang ramah anak, konkret, kontekstual dengan kehidupan sehari-hari di Lombok Barat, dan mudah dibaca di layar PID.',
    '- Sajikan dalam format terstruktur per bagian agar mudah disalin ke template media.',
    '- DILARANG mengarang data murid, nama pribadi murid, atau klaim statistik yang tidak diberikan oleh guru.',
    '- Pastikan seluruh contoh visual dan teks bebas stereotip, aman, serta inklusif.',
  ].join('\n');
}

export function extractHtmlMiniAppCode(rawResult: string): string | null {
  const trimmed = rawResult.trim();
  if (!trimmed) return null;

  const fencedMatch = trimmed.match(/```(?:html)?\s*([\s\S]*?)```/i);
  const candidate = (fencedMatch ? fencedMatch[1] : trimmed).trim();

  if (
    /<!doctype\s+html/i.test(candidate) ||
    /<html[\s>]/i.test(candidate) ||
    (/<body[\s>]/i.test(candidate) && /<\/body>/i.test(candidate))
  ) {
    return candidate;
  }
  return null;
}

export function buildArticlePrompt(
  article: ArticleData,
  schoolInfo?: { teacherName?: string; schoolName?: string }
): string {
  const teacher = schoolInfo?.teacherName?.trim() || 'Guru SD/MI';
  const school = schoolInfo?.schoolName?.trim() || 'Satuan Pendidikan SD/MI Lombok Barat';

  return [
    '=== PROMPT ARTIKEL PRAKTIK BAIK PENDIDIKAN (LK 3 BAGIAN A) ===',
    '',
    'PERAN:',
    'Bertindaklah sebagai editor artikel praktik baik pendidikan dasar (SD/MI) yang menulis dengan gaya reflektif, jernih, manusiawi, dan mudah dipahami oleh sesama guru.',
    '',
    'TUGAS:',
    'Susun draf artikel praktik baik sepanjang 300 hingga 500 kata berdasarkan CATATAN ASLI GURU di bawah ini.',
    '',
    'ATURAN KETAT INTEGRITAS DATA & PERLINDUNGAN ANAK:',
    '1. DILARANG KERAS mengarang angka statistik, persentase peningkatan, nilai ujian, atau kutipan murid/orang tua yang TIDAK tertulis pada catatan guru.',
    '2. DILARANG mencantumkan nama lengkap murid, NISN, NIK, alamat, atau data sensitif lainnya.',
    '3. Jika suatu bagian belum memiliki bukti angka, tuliskan secara deskriptif sesuai pengamatan guru saja (jangan menebak angka).',
    '4. Gunakan alur utuh: Judul menarik -> Konteks & Masalah -> Aksi Nyata di Kelas -> Hasil yang Diamati -> Refleksi & Rencana Tindak Lanjut.',
    '',
    'CATATAN ASLI GURU (LK 3 BAGIAN A):',
    `- Penulis / Satuan Pendidikan: ${teacher} — ${school}`,
    `- Judul Kerja: ${article.workingTitle.trim() || '(Belum diisi)'}`,
    `- Masalah di Kelas: ${article.problem.trim() || '(Belum diisi)'}`,
    `- Aksi Pembelajaran: ${article.action.trim() || '(Belum diisi)'}`,
    `- Hasil yang Diamati: ${article.result.trim() || '(Belum diisi)'}`,
    `- Refleksi Guru: ${article.reflection.trim() || '(Belum diisi)'}`,
    `- Bahan Pendukung: ${article.supportingMaterials.trim() || '(Belum diisi)'}`,
    '',
    'FORMAT KELUARAN:',
    '- Berikan 1 judul ringkas yang autentik dan 4–5 paragraf mengalir (total 300–500 kata).',
    '- Akhiri dengan daftar 3 kalimat klaim yang perlu saya verifikasi ulang terhadap catatan bukti kelas saya.',
  ].join('\n');
}
