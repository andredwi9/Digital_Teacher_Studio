import type { LearningMediaData } from '../types/studio';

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
