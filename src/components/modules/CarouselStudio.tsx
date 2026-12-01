import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileImage,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  CarouselData,
  CarouselFontId,
  CarouselSlide,
  CarouselSlideRole,
  CarouselTemplateId,
  StudioProject,
} from '../../types/studio';
import {
  buildCarouselPrompt,
  generateLocalCarouselSlides,
  parseCarouselAiOutputToSlides,
  type CarouselSlideCount,
  type CarouselSourceMode,
} from '../../utils/carouselGenerator';
import {
  exportCarouselAsPdf,
  exportCarouselAsZip,
  exportSlideAsPng,
  renderCarouselSlideToCanvas,
} from '../../utils/carouselRenderer';
import { safeParseJsonResponse } from '../../utils/lk1AutofillFallback';
import { ChildProtectionPanel } from '../shared/ChildProtectionPanel';

interface CarouselStudioProps {
  project: StudioProject;
  onUpdateProject: (updater: (prev: StudioProject) => StudioProject) => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

const TEMPLATES: Array<{ id: CarouselTemplateId; label: string }> = [
  { id: 'navy-editorial', label: 'Navy Editorial' },
  { id: 'clean-blue', label: 'Biru Bersih' },
  { id: 'warm-accent', label: 'Aksen Hangat' },
  { id: 'minimal-grid', label: 'Grid Minimalis' },
];

const SLIDE_ROLES: CarouselSlideRole[] = [
  'Judul',
  'Masalah',
  'Aksi 1',
  'Aksi 2',
  'Hasil',
  'Refleksi',
  'Penutup',
];

const COLOR_PRESETS = [
  {
    name: 'Komdigi × INOVASI (Navy)',
    primaryColor: '#102C58',
    accentColor: '#F5B82E',
    backgroundColor: '#F8FAFC',
    textColor: '#1E293B',
  },
  {
    name: 'Biru Edukasi',
    primaryColor: '#2563EB',
    accentColor: '#F5B82E',
    backgroundColor: '#FFFFFF',
    textColor: '#1E293B',
  },
  {
    name: 'Hijau Madrasah',
    primaryColor: '#14532D',
    accentColor: '#F5B82E',
    backgroundColor: '#F8FAFC',
    textColor: '#1E293B',
  },
];

export const CarouselStudio: React.FC<CarouselStudioProps> = ({
  project,
  onUpdateProject,
  onNotify,
}) => {
  const carousel = project.carousel;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // Carousel Prompt & Direct Generator state
  const [sourceMode, setSourceMode] = useState<CarouselSourceMode>('auto');
  const [slideCount, setSlideCount] = useState<CarouselSlideCount>(7);
  const [customBrief, setCustomBrief] = useState('');
  const [showPromptDrawer, setShowPromptDrawer] = useState(false);
  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [pastedAiOutput, setPastedAiOutput] = useState('');
  const [isGeneratingCarousel, setIsGeneratingCarousel] = useState(false);
  const [generateInfo, setGenerateInfo] = useState<string | null>(null);

  const safeIndex = Math.min(activeIndex, Math.max(0, carousel.slides.length - 1));
  const currentSlide = carousel.slides[safeIndex];

  const updateCarousel = (patch: Partial<CarouselData>) => {
    onUpdateProject((prev) => ({
      ...prev,
      carousel: {
        ...prev.carousel,
        ...patch,
      },
    }));
  };

  const updateSlide = (index: number, patch: Partial<CarouselSlide>) => {
    updateCarousel({
      slides: carousel.slides.map((s, i) => (i === index ? { ...s, ...patch } : s)),
    });
  };

  // Live canvas render at exact 1080x1350
  useEffect(() => {
    if (!canvasRef.current || !currentSlide) return;
    renderCarouselSlideToCanvas(
      canvasRef.current,
      carousel,
      currentSlide,
      safeIndex,
      carousel.slides.length
    ).catch(() => {});
  }, [carousel, currentSlide, safeIndex]);

  const handleAddSlide = () => {
    if (carousel.slides.length >= 7) {
      onNotify('Jumlah maksimal halaman carousel adalah 7 halaman.', 'info');
      return;
    }
    const nextRole = SLIDE_ROLES[carousel.slides.length] ?? 'Penutup';
    const created: CarouselSlide = {
      id: `slide-${Date.now()}`,
      role: nextRole,
      title: `Halaman ${carousel.slides.length + 1} · ${nextRole}`,
      body: 'Tuliskan pesan ringkas yang mudah dibaca oleh sesama guru.',
      footerNote:
        currentSlide?.footerNote || 'Praktik Baik Guru SD/MI · Komdigi × INOVASI',
      imageDataUrl: null,
      imageLayout: 'none',
      textAlign: nextRole === 'Penutup' ? 'center' : 'left',
    };
    const nextSlides = [...carousel.slides, created];
    updateCarousel({ slides: nextSlides });
    setActiveIndex(nextSlides.length - 1);
  };

  const handleDuplicateSlide = () => {
    if (!currentSlide) return;
    if (carousel.slides.length >= 7) {
      onNotify('Carousel sudah mencapai batas maksimal 7 halaman.', 'warning');
      return;
    }
    const copy: CarouselSlide = {
      ...currentSlide,
      id: `slide-copy-${Date.now()}`,
      title: `${currentSlide.title} (Salinan)`,
    };
    const nextSlides = [
      ...carousel.slides.slice(0, safeIndex + 1),
      copy,
      ...carousel.slides.slice(safeIndex + 1),
    ];
    updateCarousel({ slides: nextSlides });
    setActiveIndex(safeIndex + 1);
    onNotify('Halaman carousel berhasil diduplikasi.', 'success');
  };

  const handleDeleteSlide = () => {
    if (carousel.slides.length <= 5) {
      onNotify('Jumlah minimal halaman carousel praktik baik adalah 5 halaman.', 'warning');
      return;
    }
    const nextSlides = carousel.slides.filter((_, idx) => idx !== safeIndex);
    updateCarousel({ slides: nextSlides });
    setActiveIndex(Math.max(0, safeIndex - 1));
    onNotify('Halaman berhasil dihapus.', 'info');
  };

  const handleMoveSlide = (direction: -1 | 1) => {
    const target = safeIndex + direction;
    if (target < 0 || target >= carousel.slides.length) return;
    const nextSlides = [...carousel.slides];
    const [moved] = nextSlides.splice(safeIndex, 1);
    nextSlides.splice(target, 0, moved);
    updateCarousel({ slides: nextSlides });
    setActiveIndex(target);
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentSlide) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSlide(safeIndex, {
          imageDataUrl: reader.result,
          imageLayout: currentSlide.imageLayout === 'none' ? 'bottom' : currentSlide.imageLayout,
        });
        onNotify(
          'Gambar diunggah. Pastikan foto tidak menampilkan wajah murid tanpa izin tertulis.',
          'info'
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const runExport = async (type: 'png' | 'pdf' | 'zip') => {
    setIsExporting(true);
    try {
      if (type === 'png') {
        await exportSlideAsPng(carousel, safeIndex, project.name);
        onNotify(`Halaman ${safeIndex + 1} berhasil diekspor sebagai PNG (1080×1350).`, 'success');
      } else if (type === 'pdf') {
        await exportCarouselAsPdf(carousel, project.name);
        onNotify(`Seluruh ${carousel.slides.length} halaman diekspor sebagai PDF.`, 'success');
      } else {
        await exportCarouselAsZip(carousel, project.name);
        onNotify(`Seluruh ${carousel.slides.length} halaman PNG diekspor dalam berkas ZIP.`, 'success');
      }
    } catch {
      onNotify('Gagal mengekspor berkas. Silakan coba lagi.', 'warning');
    } finally {
      setIsExporting(false);
    }
  };

  const handleGeneratePrompt = () => {
    const prompt = buildCarouselPrompt(project, {
      slideCount,
      sourceMode,
      customBrief,
    });
    setGeneratedPrompt(prompt);
    setShowPromptDrawer(true);
    onNotify(
      `Prompt Carousel (${slideCount} halaman, anti-fabrikasi) berhasil disusun dari data proyek Anda.`,
      'success'
    );
  };

  const handleCopyPrompt = async () => {
    const textToCopy =
      generatedPrompt.trim() ||
      buildCarouselPrompt(project, { slideCount, sourceMode, customBrief });
    if (!generatedPrompt.trim()) {
      setGeneratedPrompt(textToCopy);
    }
    try {
      await navigator.clipboard.writeText(textToCopy);
      onNotify('Prompt Carousel disalin. Tempel di ChatGPT atau Gemini lalu bawa hasilnya ke sini.', 'success');
    } catch {
      onNotify('Salin manual teks prompt dari kotak di bawah ini.', 'info');
    }
  };

  const handleApplyPastedAi = () => {
    const parsedSlides = parseCarouselAiOutputToSlides(pastedAiOutput, project);
    if (parsedSlides.length === 0) {
      onNotify(
        'Format hasil AI belum terbaca. Tempel JSON slide atau daftar "Slide 1: ..." yang dihasilkan ChatGPT/Gemini.',
        'warning'
      );
      return;
    }
    updateCarousel({ slides: parsedSlides });
    setActiveIndex(0);
    setGenerateInfo(
      `${parsedSlides.length} halaman carousel berhasil diterapkan dari hasil AI yang Bapak/Ibu tempel dan siap disunting di kanvas.`
    );
    onNotify(
      `${parsedSlides.length} halaman carousel dari hasil AI berhasil dimuat ke kanvas.`,
      'success'
    );
  };

  const handleGenerateCarouselDirectly = async () => {
    setIsGeneratingCarousel(true);
    const prompt = buildCarouselPrompt(project, {
      slideCount,
      sourceMode,
      customBrief,
    });
    setGeneratedPrompt(prompt);

    const footerNote =
      [project.teacherName.trim(), project.schoolName.trim()].filter(Boolean).join(' · ') ||
      'Praktik Baik Guru SD/MI · Komdigi × INOVASI Lombok Barat';

    const applyLocalFallback = (reason: string) => {
      const localSlides = generateLocalCarouselSlides(project, {
        slideCount,
        sourceMode,
        customBrief,
      });
      updateCarousel({ slides: localSlides });
      setActiveIndex(0);
      setGenerateInfo(
        `${reason} ${localSlides.length} halaman carousel langsung disusun otomatis dari catatan proyek Anda (mode cerdas luring) dan bebas disunting.`
      );
      onNotify(
        `Carousel ${localSlides.length} halaman berhasil dibuat langsung di aplikasi dan siap diedit.`,
        'success'
      );
    };

    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        applyLocalFallback('Perangkat dalam mode luring.');
        return;
      }

      const response = await fetch('/api/carousel-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          slideCount,
          footerNote,
        }),
      });

      const parsed = await safeParseJsonResponse<{
        slides?: Array<{ role?: string; title?: string; body?: string; footerNote?: string }>;
        error?: string;
      }>(response);

      if (
        parsed.ok &&
        parsed.isJson &&
        Array.isArray(parsed.data?.slides) &&
        parsed.data.slides.length > 0
      ) {
        const aiSlides = parseCarouselAiOutputToSlides(
          JSON.stringify({ slides: parsed.data.slides }),
          project
        );
        if (aiSlides.length >= 5) {
          updateCarousel({ slides: aiSlides });
          setActiveIndex(0);
          setGenerateInfo(
            `${aiSlides.length} halaman carousel berhasil dibuat langsung oleh AI di aplikasi berdasarkan data asli LK 1 / LK 3 Anda. Periksa dan sunting setiap halaman sebelum diekspor.`
          );
          onNotify(
            `Carousel ${aiSlides.length} halaman berhasil digenerate langsung di aplikasi!`,
            'success'
          );
          return;
        }
      }

      const reason =
        parsed.status === 429
          ? 'Kuota server AI sedang padat sementara.'
          : !parsed.isJson || parsed.status === 404 || parsed.status === 405
          ? 'Mode cerdas luring aktif.'
          : 'Mode cerdas luring otomatis digunakan.';
      applyLocalFallback(reason);
    } catch {
      applyLocalFallback('Koneksi ke server AI sedang tidak tersedia.');
    } finally {
      setIsGeneratingCarousel(false);
    }
  };

  const scanText = carousel.slides.map((s) => `${s.title} ${s.body} ${s.footerNote}`).join('\n');

  return (
    <div className="space-y-6">
      {/* Header & Exports */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#2563EB]">
            Modul 05 · Ukuran Standar 1080 × 1350 px (4:5)
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#102C58]">Carousel Studio</h1>
          <p className="mt-1 text-sm text-slate-600">
            Rancang 5–7 halaman visual praktik baik siap unggah ke Google Sites atau media berbagi guru.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => runExport('png')}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <FileImage className="h-4 w-4" />
            PNG Halaman Ini
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => runExport('pdf')}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <FileText className="h-4 w-4" />
            PDF Semua
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => runExport('zip')}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap"
          >
            <FileArchive className="h-4 w-4" />
            {isExporting ? 'Mengekspor…' : 'Ekspor ZIP (Semua PNG)'}
          </button>
        </div>
      </div>

      {/* Carousel Generator: Direct In-App Generate & Prompt AI Workflow */}
      <section
        data-testid="carousel-generator-panel"
        className="rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50/80 via-white to-slate-50 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
              <Sparkles className="h-3.5 w-3.5 text-[#F5B82E]" />
              Generator Carousel Otomatis &amp; Prompt AI
            </p>
            <h2 className="mt-0.5 text-base font-bold text-[#102C58]">
              Susun 5–7 Halaman Carousel dari LK 1 / LK 3 Tanpa Mengarang Data
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Buat langsung seluruh slide di kanvas aplikasi ini dengan 1 klik, atau hasilkan prompt siap tempel ke ChatGPT / Gemini.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleGeneratePrompt}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#102C58] hover:bg-slate-50"
            >
              <FileText className="h-4 w-4 text-[#2563EB]" />
              Generate Prompt Carousel
            </button>
            <button
              type="button"
              disabled={isGeneratingCarousel}
              onClick={() => void handleGenerateCarouselDirectly()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#102C58] px-4 py-2 text-xs font-bold text-white hover:bg-[#0C2245] disabled:opacity-60"
            >
              {isGeneratingCarousel ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#F5B82E]" />
              ) : (
                <Wand2 className="h-4 w-4 text-[#F5B82E]" />
              )}
              {isGeneratingCarousel
                ? 'Menyusun Carousel…'
                : 'Generate Carousel Langsung di Aplikasi'}
            </button>
          </div>
        </div>

        {/* Options Row */}
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="carousel-source-select" className="block text-xs font-semibold text-slate-700">
              Sumber Isi Carousel
            </label>
            <select
              id="carousel-source-select"
              value={sourceMode}
              onChange={(e) => setSourceMode(e.target.value as CarouselSourceMode)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
            >
              <option value="auto">Otomatis (Gabungan LK 3 &amp; LK 1)</option>
              <option value="media">Dari Learning Media Studio (LK 1)</option>
              <option value="article">Dari Artikel Praktik Baik (LK 3)</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="carousel-count-select" className="block text-xs font-semibold text-slate-700">
              Jumlah Halaman
            </label>
            <select
              id="carousel-count-select"
              value={slideCount}
              onChange={(e) => setSlideCount(Number(e.target.value) as CarouselSlideCount)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
            >
              <option value={5}>5 Halaman (Ringkas)</option>
              <option value={6}>6 Halaman (Standar)</option>
              <option value={7}>7 Halaman (Lengkap)</option>
            </select>
          </div>

          <div className="md:col-span-5">
            <label htmlFor="carousel-brief-input" className="block text-xs font-semibold text-slate-700">
              Arahan / Fokus Tambahan Guru (opsional)
            </label>
            <input
              id="carousel-brief-input"
              type="text"
              value={customBrief}
              onChange={(e) => setCustomBrief(e.target.value)}
              placeholder="Contoh: Tonjolkan kegiatan luring dan kerja sama kelompok murid"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>

        {generateInfo && (
          <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50/80 px-3.5 py-2.5 text-xs text-green-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
            <p>{generateInfo}</p>
          </div>
        )}

        {/* Collapsible Prompt & Paste AI Result Drawer */}
        <div className="border-t border-blue-200/70 pt-3">
          <button
            type="button"
            onClick={() => {
              if (!showPromptDrawer && !generatedPrompt.trim()) {
                setGeneratedPrompt(
                  buildCarouselPrompt(project, { slideCount, sourceMode, customBrief })
                );
              }
              setShowPromptDrawer((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
          >
            {showPromptDrawer ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
            {showPromptDrawer
              ? 'Sembunyikan Panel Prompt & Tempel Hasil AI Eksternal'
              : 'Buka Panel Prompt & Tempel Hasil AI (ChatGPT / Gemini)'}
          </button>

          {showPromptDrawer && (
            <div className="mt-3 grid gap-4 lg:grid-cols-2">
              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="carousel-prompt-box" className="text-xs font-bold text-[#102C58]">
                    1. Prompt Carousel Siap Salin
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyPrompt()}
                      className="inline-flex min-h-8 items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Salin Prompt
                    </button>
                    <a
                      href="https://chatgpt.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#102C58] hover:bg-slate-50"
                    >
                      ChatGPT
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href="https://gemini.google.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#102C58] hover:bg-slate-50"
                    >
                      Gemini
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <textarea
                  id="carousel-prompt-box"
                  rows={7}
                  value={generatedPrompt}
                  onChange={(e) => setGeneratedPrompt(e.target.value)}
                  placeholder="Klik 'Generate Prompt Carousel' untuk menyusun prompt otomatis dari proyek Anda..."
                  className="w-full rounded-lg border border-slate-300 bg-slate-50/70 p-2.5 font-mono text-[11px] leading-relaxed text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="carousel-ai-paste" className="text-xs font-bold text-[#102C58]">
                    2. Tempel Hasil ChatGPT / Gemini di Sini
                  </label>
                  <button
                    type="button"
                    disabled={!pastedAiOutput.trim()}
                    onClick={handleApplyPastedAi}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md bg-[#2563EB] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-40"
                  >
                    Terapkan ke Slide Carousel
                  </button>
                </div>
                <textarea
                  id="carousel-ai-paste"
                  rows={7}
                  value={pastedAiOutput}
                  onChange={(e) => setPastedAiOutput(e.target.value)}
                  placeholder='Tempel hasil JSON ({"slides": [...]}) atau teks "Slide 1: Judul..." dari ChatGPT / Gemini lalu klik "Terapkan ke Slide Carousel"...'
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs leading-relaxed text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Slide Strip Navigation (5-7 pages) */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <p className="text-xs font-semibold text-slate-600 tabular-nums">
            Urutan Halaman ({carousel.slides.length} dari 5–7 halaman)
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleMoveSlide(-1)}
              disabled={safeIndex === 0}
              aria-label="Geser halaman ke kiri"
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
              Geser Kiri
            </button>
            <button
              type="button"
              onClick={() => handleMoveSlide(1)}
              disabled={safeIndex === carousel.slides.length - 1}
              aria-label="Geser halaman ke kanan"
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Geser Kanan
              <ArrowDown className="h-3.5 w-3.5 -rotate-90" />
            </button>
            <button
              type="button"
              onClick={handleDuplicateSlide}
              disabled={carousel.slides.length >= 7}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplikasi
            </button>
            <button
              type="button"
              onClick={handleAddSlide}
              disabled={carousel.slides.length >= 7}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#102C58] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0C2245] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
            <button
              type="button"
              onClick={handleDeleteSlide}
              disabled={carousel.slides.length <= 5}
              aria-label="Hapus halaman aktif"
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {carousel.slides.map((s, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`rounded-lg border p-2.5 text-left transition-colors ${
                  active
                    ? 'border-[#2563EB] bg-blue-50/70'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                }`}
              >
                <p className="text-[11px] font-bold text-[#102C58] tabular-nums">
                  {idx + 1}. {s.role}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-600">
                  {s.title || '(Tanpa judul)'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split: Live 1080x1350 Preview + Editor Controls */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Live 1080x1350 Canvas Preview */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
            <span className="font-semibold text-[#102C58]">
              Pratinjau Halaman {safeIndex + 1} / {carousel.slides.length}
            </span>
            <span>1080 × 1350 px</span>
          </div>

          <div className="mx-auto max-w-[380px] overflow-hidden rounded-xl border border-slate-200 shadow-sm">
            <canvas
              ref={canvasRef}
              width={1080}
              height={1350}
              data-testid="carousel-preview-canvas"
              className="block h-auto w-full"
            />
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => runExport('png')}
              className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
            >
              <Download className="h-3.5 w-3.5" />
              Unduh Pratinjau Ini (PNG 1080×1350)
            </button>
          </div>
        </div>

        {/* Right: Slide Content & Global Style Controls */}
        {currentSlide && (
          <div className="lg:col-span-7 space-y-5">
            {/* Slide Text & Image Editor */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#102C58]">
                  Isi & Tata Letak Halaman {safeIndex + 1}
                </h2>
                <div className="flex items-center gap-2">
                  <label htmlFor="slide-role-select" className="text-xs font-medium text-slate-600">
                    Peran:
                  </label>
                  <select
                    id="slide-role-select"
                    value={currentSlide.role}
                    onChange={(e) =>
                      updateSlide(safeIndex, {
                        role: e.target.value as CarouselSlideRole,
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    {SLIDE_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="slide-title-input" className="block text-xs font-semibold text-slate-700">
                  Judul Halaman
                </label>
                <input
                  id="slide-title-input"
                  type="text"
                  value={currentSlide.title}
                  onChange={(e) => updateSlide(safeIndex, { title: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="slide-body-input" className="block text-xs font-semibold text-slate-700">
                  Teks Utama (ringkas agar mudah dibaca di layar ponsel)
                </label>
                <textarea
                  id="slide-body-input"
                  rows={4}
                  value={currentSlide.body}
                  onChange={(e) => updateSlide(safeIndex, { body: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="slide-footer-input" className="block text-xs font-semibold text-slate-700">
                    Catatan Kaki / Nama Guru
                  </label>
                  <input
                    id="slide-footer-input"
                    type="text"
                    value={currentSlide.footerNote}
                    onChange={(e) => updateSlide(safeIndex, { footerNote: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700">Perataan Teks</span>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    {(['left', 'center'] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        onClick={() => updateSlide(safeIndex, { textAlign: align })}
                        className={`min-h-9 rounded-lg border text-xs font-semibold ${
                          currentSlide.textAlign === align
                            ? 'border-[#2563EB] bg-[#2563EB] text-white'
                            : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {align === 'left' ? 'Rata Kiri' : 'Rata Tengah'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Image Upload & Placement */}
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Gambar Pendukung Halaman (Opsional)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ImagePlus className="h-4 w-4" />
                      Unggah Gambar
                    </button>
                    {currentSlide.imageDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSlide(safeIndex, { imageDataUrl: null, imageLayout: 'none' })
                        }
                        className="min-h-9 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Hapus Gambar
                      </button>
                    )}
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUploadImage}
                      className="hidden"
                      aria-label="Unggah gambar carousel"
                    />
                  </div>
                </div>

                {currentSlide.imageDataUrl && (
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'top', label: 'Gambar di Atas' },
                      { id: 'bottom', label: 'Gambar di Bawah' },
                      { id: 'background', label: 'Latar Belakang' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          updateSlide(safeIndex, {
                            imageLayout: opt.id as CarouselSlide['imageLayout'],
                          })
                        }
                        className={`min-h-9 rounded-lg border px-2 text-xs font-semibold ${
                          currentSlide.imageLayout === opt.id
                            ? 'border-[#102C58] bg-[#102C58] text-white'
                            : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Design Theme: Template, Colors & Typography */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="text-base font-bold text-[#102C58]">
                Template Desain, Warna & Tipografi (Berlaku ke Semua Halaman)
              </h2>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => updateCarousel({ templateId: tpl.id })}
                    className={`min-h-10 rounded-lg border px-3 py-2 text-xs font-semibold ${
                      carousel.templateId === tpl.id
                        ? 'border-[#2563EB] bg-[#2563EB] text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Palet Cepat:</span>
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() =>
                      updateCarousel({
                        primaryColor: preset.primaryColor,
                        accentColor: preset.accentColor,
                        backgroundColor: preset.backgroundColor,
                        textColor: preset.textColor,
                      })
                    }
                    className="inline-flex min-h-8 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    {preset.name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Warna Utama
                  <input
                    type="color"
                    value={carousel.primaryColor}
                    onChange={(e) => updateCarousel({ primaryColor: e.target.value })}
                    className="mt-1 h-9 w-full cursor-pointer rounded-md border border-slate-300 bg-white p-1"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Warna Aksen
                  <input
                    type="color"
                    value={carousel.accentColor}
                    onChange={(e) => updateCarousel({ accentColor: e.target.value })}
                    className="mt-1 h-9 w-full cursor-pointer rounded-md border border-slate-300 bg-white p-1"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Latar Terang
                  <input
                    type="color"
                    value={carousel.backgroundColor}
                    onChange={(e) => updateCarousel({ backgroundColor: e.target.value })}
                    className="mt-1 h-9 w-full cursor-pointer rounded-md border border-slate-300 bg-white p-1"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Warna Teks
                  <input
                    type="color"
                    value={carousel.textColor}
                    onChange={(e) => updateCarousel({ textColor: e.target.value })}
                    className="mt-1 h-9 w-full cursor-pointer rounded-md border border-slate-300 bg-white p-1"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="carousel-font" className="block text-xs font-semibold text-slate-700">
                    Jenis Huruf (Font)
                  </label>
                  <select
                    id="carousel-font"
                    value={carousel.fontFamily}
                    onChange={(e) =>
                      updateCarousel({ fontFamily: e.target.value as CarouselFontId })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800"
                  >
                    <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                    <option value="Georgia">Georgia (Editorial)</option>
                    <option value="IBM Plex Mono">IBM Plex Mono</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="title-size" className="flex justify-between text-xs font-semibold text-slate-700 tabular-nums">
                    <span>Ukuran Judul</span>
                    <span>{carousel.titleFontSize}px</span>
                  </label>
                  <input
                    id="title-size"
                    type="range"
                    min={42}
                    max={80}
                    value={carousel.titleFontSize}
                    onChange={(e) => updateCarousel({ titleFontSize: Number(e.target.value) })}
                    className="mt-2 w-full accent-[#2563EB]"
                  />
                </div>

                <div>
                  <label htmlFor="body-size" className="flex justify-between text-xs font-semibold text-slate-700 tabular-nums">
                    <span>Ukuran Isi</span>
                    <span>{carousel.bodyFontSize}px</span>
                  </label>
                  <input
                    id="body-size"
                    type="range"
                    min={24}
                    max={46}
                    value={carousel.bodyFontSize}
                    onChange={(e) => updateCarousel({ bodyFontSize: Number(e.target.value) })}
                    className="mt-2 w-full accent-[#2563EB]"
                  />
                </div>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Child Protection Guard Integrated */}
      <ChildProtectionPanel
        contentToScan={scanText}
        checklist={project.childProtection}
        onChangeChecklist={(next) =>
          onUpdateProject((prev) => ({ ...prev, childProtection: next }))
        }
        compact
      />
    </div>
  );
};
