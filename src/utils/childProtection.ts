import type { ChildProtectionChecklist } from '../types/studio';

export interface GuardAlert {
  id: string;
  severity: 'tinggi' | 'sedang';
  category:
    | 'Data Pribadi Murid'
    | 'Informasi Sensitif'
    | 'Keakuratan Klaim'
    | 'Izin Visual'
    | 'Penggunaan AI';
  message: string;
  recommendation: string;
  excerpt?: string;
}

export interface GuardScanResult {
  alerts: GuardAlert[];
  isChecklistComplete: boolean;
  isReadyForPublication: boolean;
  missingChecklistLabels: string[];
}

const CHECKLIST_LABELS: Record<
  keyof Omit<ChildProtectionChecklist, 'confirmedByName' | 'confirmedAt'>,
  string
> = {
  noPersonalStudentData: 'Tidak ada data pribadi murid (nama lengkap, NISN, NIK, alamat, kontak)',
  photoVideoConsentObtained: 'Izin penggunaan foto/video murid telah diperoleh atau wajah disamarkan',
  noSensitiveInfo: 'Tidak memuat informasi sensitif (kesehatan, kondisi keluarga, nilai individu)',
  visualAppropriatenessChecked: 'Visual ramah anak, sopan, inklusif, dan layak publikasi',
  claimsAccuracyVerified: 'Klaim hasil belajar berasal dari catatan guru, bukan data rekaan',
  responsibleAiUsageChecked: 'Hasil bantuan AI telah ditinjau ulang dan disunting secara bertanggung jawab',
  humanFinalConfirmation: 'Konfirmasi akhir oleh guru (peninjauan manusia)',
};

export function scanContentForChildProtection(text: string): GuardAlert[] {
  const alerts: GuardAlert[] = [];
  const normalized = text.trim();
  if (!normalized) {
    return alerts;
  }

  // 1. Phone numbers (Indonesian mobile/landline patterns)
  const phoneRegex = /(?:\+62|62|08)\d[\d\s-]{7,13}/g;
  const phoneMatches = normalized.match(phoneRegex);
  if (phoneMatches && phoneMatches.length > 0) {
    alerts.push({
      id: 'phone-detected',
      severity: 'tinggi',
      category: 'Data Pribadi Murid',
      message: 'Terdeteksi pola nomor telepon atau WhatsApp.',
      recommendation: 'Hapus nomor kontak pribadi murid, orang tua, atau sekolah dari konten publik.',
      excerpt: phoneMatches[0],
    });
  }

  // 2. Email addresses
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const emailMatches = normalized.match(emailRegex);
  if (emailMatches && emailMatches.length > 0) {
    alerts.push({
      id: 'email-detected',
      severity: 'tinggi',
      category: 'Data Pribadi Murid',
      message: 'Terdeteksi alamat surel (email) dalam teks.',
      recommendation: 'Pastikan alamat surel murid atau pribadi tidak ditampilkan secara terbuka.',
      excerpt: emailMatches[0],
    });
  }

  // 3. NISN (10 digits) or NIK (16 digits)
  const idNumberRegex = /\b\d{10,16}\b/g;
  const idMatches = normalized.match(idNumberRegex);
  if (idMatches && idMatches.length > 0) {
    alerts.push({
      id: 'id-number-detected',
      severity: 'tinggi',
      category: 'Data Pribadi Murid',
      message: 'Terdeteksi deretan angka panjang yang menyerupai NISN atau NIK.',
      recommendation: 'Hapus seluruh nomor identitas murid (NISN, NIK, atau nomor induk) sebelum publikasi.',
      excerpt: idMatches[0],
    });
  }

  // 4. Student full name mention cues ("Murid bernama ...", "siswa atas nama ...")
  const studentNameCue =
    /(?:[Mm]urid|[Ss]iswa|[Aa]nak|[Pp]eserta\s+[Dd]idik)\s+(?:bernama|atas\s+nama|berinisial)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2}/g;
  const nameMatches = normalized.match(studentNameCue);
  if (nameMatches && nameMatches.length > 0) {
    alerts.push({
      id: 'student-name-detected',
      severity: 'tinggi',
      category: 'Data Pribadi Murid',
      message: 'Terdeteksi penyebutan nama lengkap murid.',
      recommendation: 'Ganti nama lengkap murid dengan sebutan umum seperti "seorang murid kelas 4" atau nama samaran yang jelas.',
      excerpt: nameMatches[0],
    });
  }

  // 5. Sensitive info keywords (health, disability stigma, family financial/domestic issues, individual grades)
  const sensitiveRegex =
    /\b(alamat rumah|dusun|rt\s*\d+|rw\s*\d+|yatim piatu|perceraian orang tua|keluarga miskin|gangguan jiwa|nilai\s+\d{1,3}\s+untuk|peringkat\s+terakhir)\b/gi;
  const sensitiveMatches = normalized.match(sensitiveRegex);
  if (sensitiveMatches && sensitiveMatches.length > 0) {
    alerts.push({
      id: 'sensitive-info-detected',
      severity: 'tinggi',
      category: 'Informasi Sensitif',
      message: 'Terdeteksi potensi informasi sensitif terkait alamat, keluarga, atau nilai individu murid.',
      recommendation: 'Lindungi martabat dan privasi murid dengan menyajikan informasi secara agregat dan tanpa detail lokasi/keluarga.',
      excerpt: sensitiveMatches[0],
    });
  }

  // 6. Photo/video consent cue
  const photoCue = /\b(foto murid|video murid|wajah murid|rekaman kelas|dokumentasi wajah)\b/gi;
  const photoMatches = normalized.match(photoCue);
  if (photoMatches && photoMatches.length > 0) {
    alerts.push({
      id: 'visual-consent-reminder',
      severity: 'sedang',
      category: 'Izin Visual',
      message: 'Konten menyebut foto atau video murid.',
      recommendation: 'Pastikan izin tertulis dari orang tua/sekolah telah diperoleh, atau ambil sudut dari belakang/fokus pada karya murid.',
      excerpt: photoMatches[0],
    });
  }

  // 7. Unverified statistical/percentage claims cue
  const statsRegex = /\b\d{1,3}(?:[.,]\d+)?\s*(?:%|persen\b)/gi;
  const statsMatches = normalized.match(statsRegex);
  if (statsMatches && statsMatches.length > 0) {
    alerts.push({
      id: 'claims-accuracy-reminder',
      severity: 'sedang',
      category: 'Keakuratan Klaim',
      message: 'Terdeteksi angka persentase hasil belajar dalam konten.',
      recommendation: 'Pastikan setiap angka benar-benar berasal dari catatan observasi atau asesmen guru sendiri, bukan dibuat otomatis oleh AI.',
      excerpt: statsMatches[0],
    });
  }

  // 8. Unedited AI placeholder cues
  const aiPlaceholderRegex = /(\[isi\s+.*?\]|\[nama\s+.*?\]|sebagai model bahasa|as an ai language model)/gi;
  const aiMatches = normalized.match(aiPlaceholderRegex);
  if (aiMatches && aiMatches.length > 0) {
    alerts.push({
      id: 'ai-placeholder-detected',
      severity: 'sedang',
      category: 'Penggunaan AI',
      message: 'Terdeteksi teks placeholder atau frasa mentah hasil AI yang belum disunting.',
      recommendation: 'Tinjau dan sunting kembali seluruh draf agar sesuai dengan praktik nyata guru di kelas.',
      excerpt: aiMatches[0],
    });
  }

  return alerts;
}

export function evaluateChildProtection(
  contentText: string,
  checklist: ChildProtectionChecklist
): GuardScanResult {
  const alerts = scanContentForChildProtection(contentText);

  const requiredKeys = Object.keys(CHECKLIST_LABELS) as Array<
    keyof Omit<ChildProtectionChecklist, 'confirmedByName' | 'confirmedAt'>
  >;

  const missingChecklistLabels = requiredKeys
    .filter((key) => !checklist[key])
    .map((key) => CHECKLIST_LABELS[key]);

  const isChecklistComplete = missingChecklistLabels.length === 0;
  const hasHumanName = checklist.confirmedByName.trim().length >= 2;
  const isReadyForPublication =
    isChecklistComplete && checklist.humanFinalConfirmation && hasHumanName;

  return {
    alerts,
    isChecklistComplete,
    isReadyForPublication,
    missingChecklistLabels,
  };
}

export function getChildProtectionLabels() {
  return CHECKLIST_LABELS;
}
