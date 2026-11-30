import type { ArticleData, LearningMediaData } from '../types/studio';

export function buildRtcfMediaPrompt(media: LearningMediaData): string {
  const focuses = media.focuses.length > 0 ? media.focuses.join(', ') : 'Literasi/Numerasi/Karakter';
  const title = media.title.trim() || '(Belum diisi)';
  const topic = media.subjectTopic.trim() || '(Belum diisi)';
  const objective = media.learningObjective.trim() || '(Belum diisi)';
  const difficulties = media.studentDifficulties.trim() || '(Belum diisi)';
  const strategy = media.classroomStrategy.trim() || '(Belum diisi)';
  const offlineAlt = media.offlineAlternative.trim() || '(Belum diisi)';
  const inclusive = media.inclusiveAdaptation.trim() || '(Belum diisi)';
  const pelita = media.pelitaLobarLink.trim() || 'Disesuaikan dengan penguatan literasi/numerasi PELITA LOBAR';
  const bsan = media.bsanLink.trim() || 'Mengintegrasikan prinsip belajar aman, nyaman, dan ramah anak (BSAN)';

  return [
    '=== PROMPT R-T-C-F — RANCANGAN MEDIA PEMBELAJARAN (LK 1) ===',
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

export function buildArticlePrompt(article: ArticleData, schoolInfo?: { teacherName?: string; schoolName?: string }): string {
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
