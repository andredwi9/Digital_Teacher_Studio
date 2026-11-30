import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  MediaResourceLink,
  PublishingData,
  StudioProject,
} from '../../types/studio';
import {
  composeDraftFromLk3,
  evaluateArticleWordCount,
} from '../../utils/articleUtils';
import { evaluateChildProtection } from '../../utils/childProtection';
import { downloadTextFile, sanitizeFilename } from '../../utils/download';
import { validateExternalUrl } from '../../utils/projectUtils';
import { ChildProtectionPanel } from '../shared/ChildProtectionPanel';

interface PublishingAssistantProps {
  project: StudioProject;
  onUpdateProject: (updater: (prev: StudioProject) => StudioProject) => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

const GOOGLE_SITES_STEPS = [
  'Buka Google Sites (sites.google.com) menggunakan akun Belajar.id atau akun Google pribadi Anda.',
  'Buat situs baru atau buka situs portofolio praktik baik milik Bapak/Ibu.',
  'Buat halaman baru untuk proyek ini, lalu salin-tempel teks artikel dari paket di bawah ini.',
  'Unggah gambar hasil ekspor Carousel Studio (PNG) melalui menu Sisipkan -> Carousel Gambar di Google Sites.',
  'Tambahkan tautan media belajar dan kuis (bila ada), lalu periksa kembali agar tidak ada data pribadi murid.',
  'Klik tombol Publikasikan di pojok kanan atas Google Sites dan pastikan setelan akses "Siapa saja yang memiliki tautan dapat melihat".',
  'Uji tautan situs publik Anda di jendela penyamaran (Incognito), lalu salin alamatnya ke formulir di bawah ini dan centang konfirmasi manual.',
];

export const PublishingAssistant: React.FC<PublishingAssistantProps> = ({
  project,
  onUpdateProject,
  onNotify,
}) => {
  const pub = project.publishing;
  const [activeTab, setActiveTab] = useState<'package' | 'links' | 'recap' | 'pengimbasan'>(
    'package'
  );
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newCategory, setNewCategory] = useState<MediaResourceLink['category']>('Media');
  const [newNotes, setNewNotes] = useState('');
  const [copiedRecap, setCopiedRecap] = useState(false);

  const updatePub = (patch: Partial<PublishingData>) => {
    onUpdateProject((prev) => ({
      ...prev,
      publishing: {
        ...prev.publishing,
        ...patch,
      },
    }));
  };

  const urlCheck = validateExternalUrl(pub.googleSiteUrl);
  const wordStats = evaluateArticleWordCount(project.article.editorText);
  const combinedScanText = [
    project.learningMedia.title,
    project.article.workingTitle,
    project.article.editorText,
    pub.siteSummary,
    ...project.carousel.slides.map((s) => `${s.title} ${s.body}`),
  ].join('\n');

  const guardEval = evaluateChildProtection(combinedScanText, project.childProtection);
  const safetyDone = pub.safetyChecklist.filter((i) => i.checked).length;

  const allLinks: MediaResourceLink[] = [
    ...project.learningMedia.savedLinks,
    ...pub.resourceLinks,
  ];

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateExternalUrl(newUrl);
    if (!newLabel.trim() || !check.isValidFormat) {
      onNotify(check.message || 'Lengkapi nama dan alamat tautan (https://...).', 'warning');
      return;
    }
    const created: MediaResourceLink = {
      id: `publnk-${Date.now()}`,
      label: newLabel.trim(),
      url: newUrl.trim(),
      category: newCategory,
      notes: newNotes.trim(),
    };
    updatePub({ resourceLinks: [...pub.resourceLinks, created] });
    setNewLabel('');
    setNewUrl('');
    setNewNotes('');
    onNotify('Tautan berhasil ditambahkan ke rekap publikasi.', 'success');
  };

  const buildSelfReportRecap = () => {
    const statusPub =
      urlCheck.isValidFormat && pub.sitePublishedConfirmedByTeacher
        ? 'Dikonfirmasi sudah dipublikasikan manual oleh guru'
        : 'Belum dikonfirmasi terbit (masih draf / perlu pengecekan manual guru)';

    const lines = [
      'REKAP TAUTAN SELF-REPORT PELATIHAN KOMDIGI × INOVASI LOMBOK BARAT',
      '==================================================================',
      `Nama Proyek        : ${project.name}`,
      `Nama Guru          : ${pub.teacherName || project.teacherName || '-'}`,
      `Sekolah / Madrasah : ${pub.schoolName || project.schoolName || '-'}`,
      `Kabupaten          : ${pub.district || 'Kabupaten Lombok Barat'}`,
      `Tautan Google Sites: ${pub.googleSiteUrl || '(Belum diisi)'}`,
      `Status Publikasi   : ${statusPub}`,
      `Status Perlindungan: ${
        guardEval.isReadyForPublication
          ? `Terkonfirmasi oleh ${project.childProtection.confirmedByName}`
          : 'Belum selesai konfirmasi guru'
      }`,
      '',
      'DAFTAR TAUTAN KARYA (MEDIA, ARTIKEL, CAROUSEL, KUIS):',
      ...(allLinks.length > 0
        ? allLinks.map((l, idx) => `${idx + 1}. [${l.category}] ${l.label}: ${l.url}`)
        : ['- Belum ada tautan tambahan']),
      '',
      'RINGKASAN KARYA:',
      `- Media LK 1    : ${project.learningMedia.title || '-'} (${project.learningMedia.schoolLevel} Kelas ${project.learningMedia.grade})`,
      `- Artikel LK 3  : ${project.article.workingTitle || '-'} (${wordStats.words} kata)`,
      `- Carousel      : ${project.carousel.slides.length} halaman (1080×1350 px)`,
      '',
      'Catatan: Pengiriman self-report dilakukan secara manual oleh guru melalui formulir resmi pelatihan.',
    ];
    return lines.join('\n');
  };

  const handleCopyRecap = async () => {
    try {
      await navigator.clipboard.writeText(buildSelfReportRecap());
      setCopiedRecap(true);
      onNotify('Rekap tautan self-report berhasil disalin.', 'success');
      window.setTimeout(() => setCopiedRecap(false), 1800);
    } catch {
      onNotify('Salin manual teks rekap pada kotak di bawah.', 'info');
    }
  };

  const handleExportRecap = () => {
    downloadTextFile(
      buildSelfReportRecap(),
      `${sanitizeFilename(project.name, 'rekap-publikasi')}-self-report.txt`
    );
    onNotify('Rekap self-report berhasil diunduh (.txt).', 'success');
  };

  const handleExportPengimbasan = () => {
    const p = pub.pengimbasan;
    const text = [
      'RENCANA BAHAN PENGIMBASAN GURU INTI SD/MI',
      'Komdigi × INOVASI Kabupaten Lombok Barat',
      '==================================================================',
      `Guru Pengimbas     : ${pub.teacherName || project.teacherName || '-'}`,
      `Sekolah / Madrasah : ${pub.schoolName || project.schoolName || '-'}`,
      `Judul Praktik Baik : ${project.article.workingTitle || project.name}`,
      '',
      `Sasaran Peserta    : ${p.targetAudience || '-'}`,
      `Format Sesi        : ${p.sessionFormat || '-'}`,
      '',
      `Pesan Kunci Pengimbasan:\n${p.keyTakeaways || '-'}`,
      '',
      `Agenda Praktik Terbimbing:\n${p.practiceAgenda || '-'}`,
      '',
      `Catatan Bahan Luring / Handout:\n${p.offlineHandoutNotes || '-'}`,
      '',
      `Tautan Portofolio Google Sites: ${pub.googleSiteUrl || '(Belum diisi)'}`,
    ].join('\n');

    downloadTextFile(
      text,
      `${sanitizeFilename(project.name, 'pengimbasan')}-rencana-pengimbasan.txt`
    );
    onNotify('Panduan bahan pengimbasan berhasil diunduh (.txt).', 'success');
  };

  const previewArticleText =
    project.article.editorText.trim() || composeDraftFromLk3(project.article);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#2563EB]">
            Modul 06 · Publikasi Manual Google Sites & Self-Report
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#102C58]">Publishing Assistant</h1>
          <p className="mt-1 text-sm text-slate-600">
            Siapkan paket artikel dan carousel, tinjau pratinjau halaman situs, kelola tautan karya, dan susun rekap self-report serta bahan pengimbasan.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportRecap}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#102C58] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C2245] whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          Ekspor Rekap Self-Report
        </button>
      </div>

      {/* Honest Manual Ownership Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4">
        <Globe className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB]" />
        <p className="text-sm text-slate-800">
          <strong>Kendali Publikasi Sepenuhnya pada Guru:</strong> Pada versi MVP ini, publikasi Google Sites dan pengiriman formulir self-report dilakukan secara manual oleh Bapak/Ibu menggunakan akun masing-masing. Aplikasi ini membantu menyiapkan konten, memvalidasi format tautan, dan mencatat konfirmasi manual Anda.
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Bagian Publishing Assistant"
        className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
      >
        {[
          { id: 'package', label: '1. Paket & Pratinjau Situs' },
          { id: 'links', label: '2. Tautan & Panduan Google Sites' },
          { id: 'recap', label: `3. Keamanan (${safetyDone}/${pub.safetyChecklist.length}) & Self-Report` },
          { id: 'pengimbasan', label: '4. Bahan Pengimbasan' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`min-h-10 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
                active
                  ? 'bg-white text-[#102C58] shadow-sm'
                  : 'text-slate-600 hover:text-[#102C58]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Package Prep + Website Preview */}
      {activeTab === 'package' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Readiness Summary */}
          <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-[#102C58]">
              Persiapan Paket Artikel & Carousel
            </h2>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-600">Artikel Praktik Baik</span>
                <span className="font-semibold text-[#102C58] tabular-nums">
                  {wordStats.words} kata
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-600">Halaman Carousel</span>
                <span className="font-semibold text-[#102C58] tabular-nums">
                  {project.carousel.slides.length} halaman (1080×1350)
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-slate-600">Perlindungan Anak</span>
                <span
                  className={`font-semibold ${
                    guardEval.isReadyForPublication ? 'text-[#16A34A]' : 'text-amber-700'
                  }`}
                >
                  {guardEval.isReadyForPublication ? 'Terkonfirmasi' : 'Belum Lengkap'}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <label htmlFor="pub-teacher" className="block text-xs font-semibold text-slate-700">
                Nama Guru pada Situs
              </label>
              <input
                id="pub-teacher"
                type="text"
                value={pub.teacherName}
                onChange={(e) => updatePub({ teacherName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
              />

              <label htmlFor="pub-school" className="block text-xs font-semibold text-slate-700">
                Sekolah / Madrasah
              </label>
              <input
                id="pub-school"
                type="text"
                value={pub.schoolName}
                onChange={(e) => updatePub({ schoolName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
              />

              <label htmlFor="pub-summary" className="block text-xs font-semibold text-slate-700">
                Ringkasan Pembuka Halaman Situs
              </label>
              <textarea
                id="pub-summary"
                rows={3}
                value={pub.siteSummary}
                onChange={(e) => updatePub({ siteSummary: e.target.value })}
                placeholder="Ringkasan singkat 1–2 kalimat untuk bagian atas halaman Google Sites..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm text-slate-800"
              />
            </div>

            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(previewArticleText);
                  onNotify('Teks artikel berhasil disalin. Siap ditempel ke Google Sites.', 'success');
                } catch {
                  onNotify('Salin teks artikel langsung dari Modul 04.', 'info');
                }
              }}
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <Copy className="h-4 w-4" />
              Salin Teks Artikel untuk Google Sites
            </button>
          </section>

          {/* Website Page Preview */}
          <section className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
              <span className="font-semibold text-[#102C58]">Pratinjau Halaman Website Guru</span>
              <span className="truncate max-w-[260px] font-mono">
                {pub.googleSiteUrl || 'sites.google.com/view/situs-guru'}
              </span>
            </div>

            <div className="bg-[#102C58] px-6 py-8 text-white">
              <p className="text-xs font-semibold text-[#F5B82E]">
                Portofolio Praktik Baik · {pub.schoolName || project.schoolName || 'SD/MI Lombok Barat'}
              </p>
              <h3 className="mt-2 text-xl font-bold leading-snug">
                {project.article.workingTitle || project.name}
              </h3>
              <p className="mt-2 text-xs text-slate-300">
                Oleh {pub.teacherName || project.teacherName || 'Guru Inti'} · {pub.district}
              </p>
              {pub.siteSummary && (
                <p className="mt-3 text-sm leading-relaxed text-slate-100">{pub.siteSummary}</p>
              )}
            </div>

            <div className="space-y-6 p-6">
              <div>
                <h4 className="text-xs font-bold text-slate-500">
                  GALERI CAROUSEL ({project.carousel.slides.length} HALAMAN)
                </h4>
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {project.carousel.slides.slice(0, 6).map((slide, i) => (
                    <div
                      key={slide.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                    >
                      <p className="text-[11px] font-bold text-[#2563EB] tabular-nums">
                        {i + 1}. {slide.role}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs font-semibold text-[#102C58]">
                        {slide.title}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-5">
                <h4 className="text-xs font-bold text-slate-500">ARTIKEL PRAKTIK BAIK</h4>
                <div className="mt-2.5 max-h-60 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {previewArticleText || 'Belum ada teks artikel. Tulis di Modul 04 (Article Studio).'}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Tab 2: Google Sites Manual Guide + Link Manager */}
      {activeTab === 'links' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Manual Guide */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#102C58]">
                Panduan Publikasi Manual Google Sites
              </h2>
              <a
                href="https://sites.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-50 whitespace-nowrap"
              >
                Buka Google Sites
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <ol className="list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-slate-700">
              {GOOGLE_SITES_STEPS.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>

            {/* Teacher Website URL & Honest Manual Confirmation */}
            <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <label htmlFor="google-site-url" className="block text-xs font-semibold text-slate-700">
                Tautan Website Guru (Google Sites)
              </label>
              <input
                id="google-site-url"
                type="url"
                value={pub.googleSiteUrl}
                onChange={(e) =>
                  updatePub({
                    googleSiteUrl: e.target.value,
                    sitePublishedConfirmedByTeacher: false,
                  })
                }
                placeholder="https://sites.google.com/view/nama-situs-guru"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
              />
              <p
                className={`text-xs font-medium ${
                  urlCheck.isValidFormat ? 'text-slate-700' : 'text-amber-700'
                }`}
              >
                {urlCheck.message}
              </p>

              <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-sm font-medium text-[#102C58]">
                <input
                  type="checkbox"
                  disabled={!urlCheck.isValidFormat}
                  checked={pub.sitePublishedConfirmedByTeacher}
                  onChange={(e) =>
                    updatePub({ sitePublishedConfirmedByTeacher: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#16A34A] disabled:opacity-40"
                />
                <span>
                  Saya mengonfirmasi telah menekan tombol &ldquo;Publikasikan&rdquo; di Google Sites dan memeriksa bahwa tautan dapat dibuka di mode penyamaran.
                </span>
              </label>

              {urlCheck.isValidFormat && !pub.sitePublishedConfirmedByTeacher && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Status masih &ldquo;Menunggu konfirmasi manual guru&rdquo; — format URL valid tidak otomatis menandakan halaman sudah terbit.
                </p>
              )}
              {urlCheck.isValidFormat && pub.sitePublishedConfirmedByTeacher && (
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  Publikasi manual telah dikonfirmasi oleh guru.
                </p>
              )}
            </div>
          </section>

          {/* Resource Links Hub */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-[#102C58]">
              Pengelolaan Tautan Media, Artikel, Carousel & Kuis
            </h2>
            <p className="text-sm text-slate-600">
              Kumpulkan seluruh tautan karya Anda di satu tempat agar mudah disalin saat mengisi self-report.
            </p>

            <form onSubmit={handleAddLink} className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Nama tautan karya..."
                  className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                />
                <select
                  aria-label="Jenis tautan karya"
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as MediaResourceLink['category'])
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
                >
                  <option value="Media">Media</option>
                  <option value="Artikel">Artikel</option>
                  <option value="Carousel">Carousel</option>
                  <option value="Kuis">Kuis</option>
                </select>
              </div>
              <input
                type="url"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Catatan singkat (opsional)"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah
                </button>
              </div>
            </form>

            <ul className="divide-y divide-slate-100">
              {pub.resourceLinks.length === 0 ? (
                <li className="py-3 text-xs text-slate-500">
                  Belum ada tautan tambahan di modul publikasi.
                </li>
              ) : (
                pub.resourceLinks.map((lnk) => (
                  <li key={lnk.id} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <a
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline"
                      >
                        <span className="truncate">{lnk.label}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                      <p className="text-xs text-slate-500">
                        {lnk.category}
                        {lnk.notes ? ` · ${lnk.notes}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updatePub({
                          resourceLinks: pub.resourceLinks.filter((i) => i.id !== lnk.id),
                        })
                      }
                      aria-label={`Hapus tautan ${lnk.label}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      )}

      {/* Tab 3: Safety Checklist + Child Protection Guard + Self-Report Recap */}
      {activeTab === 'recap' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-[#102C58]">Checklist Keamanan Publikasi</h2>
            <div className="space-y-2.5">
              {pub.safetyChecklist.map((item) => (
                <label
                  key={item.id}
                  className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-3 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() =>
                      updatePub({
                        safetyChecklist: pub.safetyChecklist.map((s) =>
                          s.id === item.id ? { ...s, checked: !s.checked } : s
                        ),
                      })
                    }
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#16A34A]"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </section>

          <ChildProtectionPanel
            contentToScan={combinedScanText}
            checklist={project.childProtection}
            onChangeChecklist={(next) =>
              onUpdateProject((prev) => ({ ...prev, childProtection: next }))
            }
          />

          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#102C58]">Rekap Tautan untuk Self-Report</h2>
                <p className="text-sm text-slate-600">
                  Salin atau unduh rekap ini lalu kirimkan secara manual pada formulir self-report pelatihan.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyRecap}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {copiedRecap ? (
                    <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedRecap ? 'Tersalin' : 'Salin Rekap'}
                </button>
                <button
                  type="button"
                  onClick={handleExportRecap}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh Rekap (.txt)
                </button>
              </div>
            </div>

            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800">
              {buildSelfReportRecap()}
            </pre>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#102C58]">
              <input
                type="checkbox"
                checked={pub.selfReportSubmittedByTeacher}
                onChange={(e) =>
                  updatePub({ selfReportSubmittedByTeacher: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#16A34A]"
              />
              <span>Tandai bahwa saya telah mengirimkan self-report secara manual kepada panitia pelatihan.</span>
            </label>
          </section>
        </div>
      )}

      {/* Tab 4: Pengimbasan Materials Prep */}
      {activeTab === 'pengimbasan' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Users className="mt-0.5 h-5 w-5 text-[#2563EB]" />
              <div>
                <h2 className="text-base font-bold text-[#102C58]">
                  Persiapan Bahan Pengimbasan Guru Inti
                </h2>
                <p className="text-sm text-slate-600">
                  Susun rencana berbagi praktik baik kepada rekan guru di sekolah, gugus, atau KKG Kecamatan.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportPengimbasan}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#102C58] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C2245] whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              Unduh Rencana Pengimbasan
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="peng-audience" className="block text-xs font-semibold text-slate-700">
                Sasaran Peserta Pengimbasan
              </label>
              <input
                id="peng-audience"
                type="text"
                value={pub.pengimbasan.targetAudience}
                onChange={(e) =>
                  updatePub({
                    pengimbasan: { ...pub.pengimbasan, targetAudience: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
              />
            </div>

            <div>
              <label htmlFor="peng-format" className="block text-xs font-semibold text-slate-700">
                Format & Durasi Sesi
              </label>
              <input
                id="peng-format"
                type="text"
                value={pub.pengimbasan.sessionFormat}
                onChange={(e) =>
                  updatePub({
                    pengimbasan: { ...pub.pengimbasan, sessionFormat: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="peng-key" className="block text-xs font-semibold text-slate-700">
                Pesan Kunci Praktik Baik yang Dibagikan
              </label>
              <textarea
                id="peng-key"
                rows={3}
                value={pub.pengimbasan.keyTakeaways}
                onChange={(e) =>
                  updatePub({
                    pengimbasan: { ...pub.pengimbasan, keyTakeaways: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800"
              />
            </div>

            <div>
              <label htmlFor="peng-agenda" className="block text-xs font-semibold text-slate-700">
                Agenda Praktik Terbimbing
              </label>
              <textarea
                id="peng-agenda"
                rows={3}
                value={pub.pengimbasan.practiceAgenda}
                onChange={(e) =>
                  updatePub({
                    pengimbasan: { ...pub.pengimbasan, practiceAgenda: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800"
              />
            </div>

            <div>
              <label htmlFor="peng-handout" className="block text-xs font-semibold text-slate-700">
                Catatan Bahan Luring / Handout Cetak
              </label>
              <textarea
                id="peng-handout"
                rows={3}
                value={pub.pengimbasan.offlineHandoutNotes}
                onChange={(e) =>
                  updatePub({
                    pengimbasan: { ...pub.pengimbasan, offlineHandoutNotes: e.target.value },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800"
              />
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
