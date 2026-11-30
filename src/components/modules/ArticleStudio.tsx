import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import type { ArticleData, StudioProject } from '../../types/studio';
import {
  buildCarouselSlidesFromArticle,
  composeDraftFromLk3,
  evaluateArticleWordCount,
  formatArticleAsPlainText,
  formatArticleAsWordHtml,
} from '../../utils/articleUtils';
import { exportArticleAsPdf } from '../../utils/carouselRenderer';
import { downloadTextFile, sanitizeFilename } from '../../utils/download';
import { buildArticlePrompt } from '../../utils/prompts';
import { AIWorkflowPanel } from '../shared/AIWorkflowPanel';
import { ChildProtectionPanel } from '../shared/ChildProtectionPanel';

interface ArticleStudioProps {
  project: StudioProject;
  onUpdateProject: (updater: (prev: StudioProject) => StudioProject) => void;
  onSendToCarousel: () => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

export const ArticleStudio: React.FC<ArticleStudioProps> = ({
  project,
  onUpdateProject,
  onSendToCarousel,
  onNotify,
}) => {
  const article = project.article;
  const wordStats = evaluateArticleWordCount(article.editorText);

  const [newClaim, setNewClaim] = useState('');
  const [newEvidence, setNewEvidence] = useState('');

  const updateArticle = (patch: Partial<ArticleData>) => {
    onUpdateProject((prev) => ({
      ...prev,
      article: {
        ...prev.article,
        ...patch,
      },
    }));
  };

  const handleGeneratePrompt = () => {
    const prompt = buildArticlePrompt(article, {
      teacherName: project.teacherName,
      schoolName: project.schoolName,
    });
    updateArticle({ generatedPrompt: prompt });
    onNotify('Prompt artikel LK 3 Bagian A berhasil dibuat.', 'success');
  };

  const handleComposeOfflineDraft = () => {
    const composed = composeDraftFromLk3(article);
    if (!composed.trim()) {
      onNotify('Isi terlebih dahulu bagian Masalah, Aksi, Hasil, dan Refleksi pada LK 3.', 'warning');
      return;
    }
    updateArticle({ editorText: composed });
    onNotify('Draf artikel disusun langsung dari catatan LK 3 Anda tanpa AI.', 'success');
  };

  const handleAddClaim = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClaim.trim()) return;
    updateArticle({
      claimVerifications: [
        ...article.claimVerifications,
        {
          id: `clm-${Date.now()}`,
          claim: newClaim.trim(),
          evidenceSource: newEvidence.trim() || 'Catatan observasi kelas guru',
          verifiedByTeacher: false,
        },
      ],
    });
    setNewClaim('');
    setNewEvidence('');
  };

  const handleExportTxt = () => {
    const txt = formatArticleAsPlainText(article, {
      teacherName: project.teacherName,
      schoolName: project.schoolName,
    });
    downloadTextFile(
      txt,
      `${sanitizeFilename(article.workingTitle || project.name, 'artikel-lk3')}.txt`
    );
    onNotify('Artikel berhasil diekspor sebagai teks (.txt).', 'success');
  };

  const handleExportDoc = () => {
    const html = formatArticleAsWordHtml(article, {
      teacherName: project.teacherName,
      schoolName: project.schoolName,
    });
    downloadTextFile(
      html,
      `${sanitizeFilename(article.workingTitle || project.name, 'artikel-lk3')}.doc`,
      'application/msword;charset=utf-8'
    );
    onNotify('Dokumen artikel (.doc) berhasil diunduh.', 'success');
  };

  const handleExportPdf = () => {
    exportArticleAsPdf(article, {
      teacherName: project.teacherName,
      schoolName: project.schoolName,
    });
    onNotify('Berkas PDF artikel berhasil diunduh.', 'success');
  };

  const handleSendToCarousel = () => {
    const authorLine = [project.teacherName, project.schoolName]
      .filter(Boolean)
      .join(' · ') || 'Praktik Baik Guru SD/MI · Komdigi × INOVASI';
    const generatedSlides = buildCarouselSlidesFromArticle(article, authorLine, true);
    onUpdateProject((prev) => ({
      ...prev,
      carousel: {
        ...prev.carousel,
        slides: generatedSlides,
      },
    }));
    onSendToCarousel();
    onNotify('Isi artikel berhasil dikirim ke Carousel Studio (7 halaman).', 'success');
  };

  const wordProgressPercent = Math.min(100, Math.round((wordStats.words / 500) * 100));
  const scanContent = [
    article.workingTitle,
    article.problem,
    article.action,
    article.result,
    article.reflection,
    article.supportingMaterials,
    article.editorText,
  ].join('\n');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#2563EB]">Modul 04 · Lembar Kerja 3 Bagian A</p>
          <h1 className="mt-1 text-2xl font-bold text-[#102C58]">Article Studio</h1>
          <p className="mt-1 text-sm text-slate-600">
            Susun artikel praktik baik sepanjang 300–500 kata dari pengalaman nyata kelas Anda. Artikel dapat ditulis mandiri tanpa harus berasal dari Modul 01.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportTxt}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            TXT
          </button>
          <button
            type="button"
            onClick={handleExportDoc}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            DOC
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            PDF
          </button>
          <button
            type="button"
            onClick={handleSendToCarousel}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Layers className="h-4 w-4" />
            Kirim ke Carousel Studio
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Anti-Fabrication Integrity Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <p className="text-sm text-slate-800">
          <strong>Prinsip Integritas Praktik Baik:</strong> Dilarang membuat data hasil pembelajaran, angka statistik, persentase, atau kutipan yang tidak berasal dari catatan asli guru. Seluruh klaim wajib memiliki bukti observasi atau karya belajar yang nyata.
        </p>
      </div>

      {/* LK 3 Bagian A Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-[#102C58]">
            1. Kerangka Catatan Guru (LK 3 Bagian A)
          </h2>
          <button
            type="button"
            onClick={handleComposeOfflineDraft}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#102C58] hover:bg-slate-50 whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            Susun Draf Langsung (Tanpa AI)
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label htmlFor="lk3-title" className="block text-xs font-semibold text-slate-700">
              Judul Kerja Artikel
            </label>
            <input
              id="lk3-title"
              type="text"
              value={article.workingTitle}
              onChange={(e) => updateArticle({ workingTitle: e.target.value })}
              placeholder="Contoh: Membantu Murid Kelas 4 Memahami Pecahan Lewat Kue Tradisional"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="lk3-problem" className="block text-xs font-semibold text-slate-700">
              Masalah / Tantangan Pembelajaran
            </label>
            <textarea
              id="lk3-problem"
              rows={3}
              value={article.problem}
              onChange={(e) => updateArticle({ problem: e.target.value })}
              placeholder="Kesulitan konkret apa yang dialami murid di kelas Anda?"
              className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="lk3-action" className="block text-xs font-semibold text-slate-700">
              Aksi Nyata yang Dilakukan
            </label>
            <textarea
              id="lk3-action"
              rows={3}
              value={article.action}
              onChange={(e) => updateArticle({ action: e.target.value })}
              placeholder="Langkah pembelajaran, media, atau strategi inklusif apa yang Anda terapkan?"
              className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="lk3-result" className="block text-xs font-semibold text-slate-700">
              Hasil yang Diamati (sesuai catatan asli guru)
            </label>
            <textarea
              id="lk3-result"
              rows={3}
              value={article.result}
              onChange={(e) => updateArticle({ result: e.target.value })}
              placeholder="Perubahan sikap, pemahaman, atau karya murid apa yang benar-benar terlihat?"
              className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="lk3-reflection" className="block text-xs font-semibold text-slate-700">
              Refleksi & Tindak Lanjut
            </label>
            <textarea
              id="lk3-reflection"
              rows={3}
              value={article.reflection}
              onChange={(e) => updateArticle({ reflection: e.target.value })}
              placeholder="Apa pelajaran paling bermakna bagi Anda dan apa yang akan diperbaiki berikutnya?"
              className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="lk3-materials" className="block text-xs font-semibold text-slate-700">
              Bahan Pendukung (tanpa data pribadi murid)
            </label>
            <input
              id="lk3-materials"
              type="text"
              value={article.supportingMaterials}
              onChange={(e) => updateArticle({ supportingMaterials: e.target.value })}
              placeholder="Contoh: Lembar kerja luring, foto karya buku catatan tanpa nama/wajah murid, tautan kuis."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* AI Prompt Workflow for Article */}
      <AIWorkflowPanel
        title="2. Prompt Generator Artikel Praktik Baik"
        subtitle="Gunakan prompt ini di ChatGPT atau Gemini untuk merapikan alur tulisan dari catatan LK 3 Anda tanpa menambah angka rekaan."
        promptValue={article.generatedPrompt}
        pastedResult={article.aiPastedDraft}
        savedAt={article.aiResultSavedAt}
        onGeneratePrompt={handleGeneratePrompt}
        onPromptChange={(next) => updateArticle({ generatedPrompt: next })}
        onPastedResultChange={(next) => updateArticle({ aiPastedDraft: next })}
        onSaveResult={() => {
          updateArticle({ aiResultSavedAt: new Date().toISOString() });
          onNotify('Draf hasil AI berhasil disimpan.', 'success');
        }}
        onApplyToEditor={() => {
          updateArticle({ editorText: article.aiPastedDraft });
          onNotify('Hasil AI diterapkan ke Editor Teks Artikel. Silakan periksa kembali setiap kalimat.', 'success');
        }}
        applyLabel="Terapkan ke Editor Artikel"
        onNotify={onNotify}
      />

      {/* Main Article Text Editor + Live Word Counter (300-500 target) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#102C58]">
              3. Editor Teks Artikel (Target 300–500 Kata)
            </h2>
            <p className="text-xs text-slate-500">
              Sunting langsung teks akhir yang akan dipasang di Google Sites dan dijadikan bahan Carousel.
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xl font-bold text-[#102C58] tabular-nums">
              {wordStats.words} <span className="text-xs font-medium text-slate-500">kata</span>
            </p>
            <p
              className={`text-xs font-semibold ${
                wordStats.status === 'ideal'
                  ? 'text-[#16A34A]'
                  : wordStats.status === 'berlebih'
                  ? 'text-amber-700'
                  : 'text-slate-600'
              }`}
            >
              {wordStats.label}
            </p>
          </div>
        </div>

        {/* Target Word Progress Bar */}
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${
                wordStats.status === 'ideal'
                  ? 'bg-[#16A34A]'
                  : wordStats.status === 'berlebih'
                  ? 'bg-amber-500'
                  : 'bg-[#2563EB]'
              }`}
              style={{ width: `${wordProgressPercent}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
            <span>0 kata</span>
            <span>Minimal 300 kata</span>
            <span>Maksimal 500 kata</span>
          </div>
        </div>

        <label htmlFor="article-main-editor" className="sr-only">
          Editor Teks Artikel Praktik Baik
        </label>
        <textarea
          id="article-main-editor"
          rows={14}
          value={article.editorText}
          onChange={(e) => updateArticle({ editorText: e.target.value })}
          placeholder="Mulai menulis artikel praktik baik Anda di sini, atau klik 'Susun Draf Langsung' / 'Terapkan ke Editor Artikel'..."
          className="w-full rounded-lg border border-slate-300 bg-white p-4 text-[15px] leading-7 text-slate-800 focus:border-[#2563EB] focus:outline-none"
        />
      </section>

      {/* Claim & Evidence Verification List */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#102C58]">
            4. Daftar Verifikasi Klaim & Bukti Nyata
          </h2>
          <p className="text-sm text-slate-600">
            Catat setiap pernyataan keberhasilan di artikel Anda beserta sumber bukti aslinya (observasi, hasil latihan, atau refleksi kelas).
          </p>
        </div>

        <form onSubmit={handleAddClaim} className="grid gap-2.5 sm:grid-cols-12">
          <input
            type="text"
            value={newClaim}
            onChange={(e) => setNewClaim(e.target.value)}
            placeholder="Klaim di artikel (mis. Murid berani menjelaskan 1/2 > 1/4)"
            className="sm:col-span-6 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
          />
          <input
            type="text"
            value={newEvidence}
            onChange={(e) => setNewEvidence(e.target.value)}
            placeholder="Sumber bukti guru (mis. Catatan observasi 12 Nov)"
            className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
          />
          <button
            type="submit"
            className="sm:col-span-2 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[#102C58] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0C2245]"
          >
            <Plus className="h-4 w-4" />
            Tambah
          </button>
        </form>

        {article.claimVerifications.length === 0 ? (
          <p className="text-xs text-slate-500">
            Belum ada daftar verifikasi klaim. Tambahkan klaim utama artikel Anda untuk memastikan akurasi bukti.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {article.claimVerifications.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={item.verifiedByTeacher}
                    onChange={() =>
                      updateArticle({
                        claimVerifications: article.claimVerifications.map((c) =>
                          c.id === item.id
                            ? { ...c, verifiedByTeacher: !c.verifiedByTeacher }
                            : c
                        ),
                      })
                    }
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-[#16A34A]"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-800">{item.claim}</p>
                    <p className="text-xs text-slate-500">
                      Bukti: {item.evidenceSource} ·{' '}
                      <span
                        className={
                          item.verifiedByTeacher
                            ? 'font-semibold text-[#16A34A]'
                            : 'text-amber-700'
                        }
                      >
                        {item.verifiedByTeacher ? 'Terverifikasi Guru' : 'Perlu dicek ulang'}
                      </span>
                    </p>
                  </div>
                </label>

                <button
                  type="button"
                  onClick={() =>
                    updateArticle({
                      claimVerifications: article.claimVerifications.filter(
                        (c) => c.id !== item.id
                      ),
                    })
                  }
                  aria-label="Hapus item klaim"
                  className="self-end sm:self-center flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Privacy & Child Protection Guard */}
      <ChildProtectionPanel
        contentToScan={scanContent}
        checklist={project.childProtection}
        onChangeChecklist={(next) =>
          onUpdateProject((prev) => ({ ...prev, childProtection: next }))
        }
      />

      {/* Footer Quick CTA to Carousel */}
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-[#16A34A]" />
          <p className="text-sm font-medium text-slate-700">
            Siap mengubah artikel ini menjadi presentasi visual 1080×1350?
          </p>
        </div>
        <button
          type="button"
          onClick={handleSendToCarousel}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
        >
          Kirim ke Carousel Studio
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
