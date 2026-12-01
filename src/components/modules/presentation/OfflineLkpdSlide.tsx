import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  WifiOff,
} from 'lucide-react';
import type { PresentationDeck, PresentationSlide } from '../../../types/studio';
import { downloadBlob, downloadTextFile, sanitizeFilename } from '../../../utils/download';
import {
  buildStudentLkpdFromDeck,
  exportLkpdPdfBlob,
  exportLkpdPrintableHtml,
} from '../../../utils/lkpdBuilder';

interface OfflineLkpdSlideProps {
  deck: PresentationDeck;
  slide: PresentationSlide;
  onNotify: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

export const OfflineLkpdSlide: React.FC<OfflineLkpdSlideProps> = ({
  deck,
  slide,
  onNotify,
}) => {
  const [includeAnswerKey, setIncludeAnswerKey] = useState(false);
  const [customTeacherNote, setCustomTeacherNote] = useState('');
  const [previewSection, setPreviewSection] = useState<'overview' | 'activities' | 'key'>('overview');

  const lkpd = useMemo(
    () => buildStudentLkpdFromDeck(deck, customTeacherNote),
    [deck, customTeacherNote]
  );

  const fileSlug = sanitizeFilename(deck.mediaTitle, 'lkpd-siswa');

  const handleDownloadPdf = () => {
    const blob = exportLkpdPdfBlob(lkpd, { includeAnswerKey });
    downloadBlob(
      blob,
      `${fileSlug}-lkpd-luring${includeAnswerKey ? '-plus-kunci' : ''}.pdf`
    );
    onNotify(
      includeAnswerKey
        ? 'LKPD Siswa Luring (.pdf A4) beserta halaman kunci jawaban guru berhasil diunduh.'
        : 'LKPD Siswa Luring (.pdf A4 siap fotokopi tanpa kunci jawaban) berhasil diunduh.',
      'success'
    );
  };

  const handleDownloadWord = () => {
    const docHtml = exportLkpdPrintableHtml(lkpd, {
      includeAnswerKey,
      forWordDoc: true,
    });
    downloadTextFile(
      docHtml,
      `${fileSlug}-lkpd-luring${includeAnswerKey ? '-plus-kunci' : ''}.doc`,
      'application/msword;charset=utf-8'
    );
    onNotify(
      'LKPD Siswa Luring (.doc) berhasil diunduh dan siap disunting luring di Word / LibreOffice.',
      'success'
    );
  };

  const handleDownloadHtml = () => {
    const html = exportLkpdPrintableHtml(lkpd, {
      includeAnswerKey,
      forWordDoc: false,
    });
    downloadTextFile(
      html,
      `${fileSlug}-lkpd-cetak${includeAnswerKey ? '-plus-kunci' : ''}.html`,
      'text/html;charset=utf-8'
    );
    onNotify(
      'LKPD Siswa Siap Cetak (.html luring) berhasil diunduh—buka di peramban lalu klik Cetak A4.',
      'success'
    );
  };

  return (
    <div className="flex flex-1 flex-col justify-between gap-4" data-testid="offline-lkpd-slide">
      {/* Header & Offline Export Buttons */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
            <WifiOff className="h-3.5 w-3.5" />
            {slide.badge}
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-[#102C58] sm:text-2xl">
            {lkpd.title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Lembar kerja murid otomatis disusun dari <strong>LK 1</strong> &amp; <strong>Interactive Classroom</strong> untuk dipakai saat pembelajaran tanpa internet atau listrik (luring).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#102C58] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0C2245] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#F5B82E]" />
            Unduh LKPD PDF (A4)
          </button>
          <button
            type="button"
            onClick={handleDownloadWord}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            Unduh Word (.doc)
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-[#102C58] hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5 text-[#2563EB]" />
            Unduh Cetak (.html)
          </button>
        </div>
      </div>

      {/* Teacher Options Bar */}
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 md:grid-cols-12 md:items-center">
        <div className="md:col-span-7">
          <label
            htmlFor="lkpd-teacher-note"
            className="block text-[11px] font-bold text-[#102C58]"
          >
            Catatan Tambahan Guru pada LKPD (opsional, tercetak di atas lembar murid)
          </label>
          <input
            id="lkpd-teacher-note"
            type="text"
            value={customTeacherNote}
            onChange={(e) => setCustomTeacherNote(e.target.value)}
            placeholder="Contoh: Kerjakan berpasangan lalu tempel hasil gambar di papan pajang kelas."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <div className="md:col-span-5 flex flex-col justify-center">
          <label className="inline-flex cursor-pointer items-start gap-2 text-xs font-semibold text-[#102C58]">
            <input
              type="checkbox"
              checked={includeAnswerKey}
              onChange={(e) => setIncludeAnswerKey(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2563EB]"
            />
            <span>
              Sertakan halaman <strong>Kunci Jawaban Guru</strong> terpisah saat ekspor
            </span>
          </label>
          <p className="mt-0.5 pl-6 text-[11px] text-slate-500">
            Biarkan tidak dicentang jika ingin langsung mencetak salinan untuk murid.
          </p>
        </div>
      </div>

      {/* Preview Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
          {[
            { id: 'overview', label: '1. Kop & Aktivitas 1–2' },
            { id: 'activities', label: '2. Tarik Garis, Susun Kata & Kuis' },
            { id: 'key', label: '3. Kunci & Panduan Guru' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPreviewSection(tab.id as typeof previewSection)}
              className={`min-h-8 rounded-md px-3 py-1 text-xs font-semibold ${
                previewSection === tab.id
                  ? 'bg-white text-[#102C58] shadow-sm'
                  : 'text-slate-600 hover:text-[#102C58]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
          <FileSpreadsheet className="h-3.5 w-3.5 text-[#16A34A]" />
          6 Aktivitas · Tanpa Data Pribadi Murid (PII)
        </span>
      </div>

      {/* Live Structured A4 Worksheet Preview */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 text-xs text-slate-700">
        {previewSection === 'overview' && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-1.5">
              <p className="font-bold text-[#102C58]">Identitas Lembar Murid (Diisi di Kertas)</p>
              <p>Nama Murid: ________________________</p>
              <p>
                Kelas / Kelompok: {lkpd.schoolLevel} Kelas {lkpd.grade} / ____________
              </p>
              <p className="pt-1 border-t border-slate-200">
                <strong>Tujuan Belajar:</strong> {lkpd.learningObjective}
              </p>
              <p>
                <strong>Alat &amp; Bahan Luring:</strong> {lkpd.offlineMaterials}
              </p>
            </div>

            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3.5 space-y-2">
              <div>
                <p className="font-bold text-[#102C58]">Aktivitas 1 · Ayo Mengamati (Pemantik)</p>
                <p className="mt-0.5 text-slate-700">{lkpd.warmUpPrompt}</p>
              </div>
              <div className="border-t border-blue-200/80 pt-2">
                <p className="font-bold text-[#102C58]">
                  Aktivitas 2 · Eksplorasi Luring ({lkpd.explorationSteps.length} Langkah)
                </p>
                <ol className="mt-1 list-decimal space-y-1 pl-4">
                  {lkpd.explorationSteps.slice(0, 3).map((step) => (
                    <li key={step.number}>
                      <strong>{step.title}:</strong> {step.instruction}
                    </li>
                  ))}
                </ol>
                {lkpd.fractionPractice ? (
                  <p className="mt-1.5 rounded bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#2563EB]">
                    + Kotak arsiran visual pecahan {lkpd.fractionPractice.numA}/
                    {lkpd.fractionPractice.denA} dan {lkpd.fractionPractice.numB}/
                    {lkpd.fractionPractice.denB} siap diwarnai dengan pensil warna.
                  </p>
                ) : lkpd.literacyVisualPrompt ? (
                  <p className="mt-1.5 rounded bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#2563EB]">
                    + Kotak Gambar / Peta Konsep Luring: {lkpd.literacyVisualPrompt}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {previewSection === 'activities' && (
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5">
              <p className="font-bold text-[#102C58]">
                Aktivitas 3 · Tarik Garis ({lkpd.matchingActivity.leftItems.length} Pasangan)
              </p>
              <ul className="space-y-1">
                {lkpd.matchingActivity.leftItems.slice(0, 4).map((item) => (
                  <li key={item.id} className="truncate">
                    <strong>{item.code}.</strong> {item.text}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5">
              <p className="font-bold text-[#102C58]">
                Aktivitas 4 · Susun Kata ({lkpd.wordPuzzles.length} Kata Kunci)
              </p>
              <ul className="space-y-1">
                {lkpd.wordPuzzles.slice(0, 4).map((wp) => (
                  <li key={wp.number}>
                    <span className="font-mono font-bold text-[#2563EB]">{wp.scrambled}</span>
                    <span className="block truncate text-[11px] text-slate-500">{wp.hint}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1.5">
              <p className="font-bold text-[#102C58]">
                Aktivitas 5–6 · Kuis ({lkpd.quizItems.length} Soal) &amp; Refleksi BSAN
              </p>
              <ul className="space-y-1">
                {lkpd.quizItems.slice(0, 2).map((q) => (
                  <li key={q.number} className="line-clamp-2">
                    <strong>{q.number}.</strong> {q.question}
                  </li>
                ))}
              </ul>
              <p className="inline-flex items-center gap-1 pt-1 text-[11px] font-semibold text-[#16A34A]">
                <CheckSquare className="h-3.5 w-3.5" />
                Dilengkapi kotak centang refleksi diri ramah anak.
              </p>
            </div>
          </div>
        )}

        {previewSection === 'key' && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3.5 space-y-1.5">
              <p className="font-bold text-[#102C58]">Kunci Tarik Garis &amp; Susun Kata</p>
              <p className="text-[11px]">
                <strong>Mencocokkan:</strong>{' '}
                {lkpd.matchingActivity.answerMap
                  .map((a) => `${a.leftCode}→${a.rightCode}`)
                  .join(' · ')}
              </p>
              <p className="text-[11px]">
                <strong>Kata Kunci:</strong>{' '}
                {lkpd.wordPuzzles.map((w) => `${w.number}. ${w.answer}`).join(' · ')}
              </p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3.5 space-y-1.5">
              <p className="font-bold text-[#102C58]">Kunci Pilihan Ganda &amp; Dukungan Inklusif</p>
              <p className="text-[11px]">
                <strong>Kuis:</strong>{' '}
                {lkpd.quizItems
                  .map((q) => `${q.number}.${String.fromCharCode(65 + q.correctIndex)}`)
                  .join(' · ')}
              </p>
              <p className="text-[11px] text-slate-600">{lkpd.inclusiveSupportNote}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
