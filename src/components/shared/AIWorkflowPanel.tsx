import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileCheck2,
  Save,
  Wand2,
} from 'lucide-react';

interface AIWorkflowPanelProps {
  title: string;
  subtitle: string;
  promptValue: string;
  pastedResult: string;
  reviewNotes?: string;
  savedAt: string | null;
  onGeneratePrompt: () => void;
  onPromptChange: (nextPrompt: string) => void;
  onPastedResultChange: (nextText: string) => void;
  onReviewNotesChange?: (nextNotes: string) => void;
  onSaveResult: () => void;
  onApplyToEditor?: () => void;
  applyLabel?: string;
  geminiLabel?: string;
  chatGptLabel?: string;
  pastedPlaceholder?: string;
  onNotify: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

export const AIWorkflowPanel: React.FC<AIWorkflowPanelProps> = ({
  title,
  subtitle,
  promptValue,
  pastedResult,
  reviewNotes = '',
  savedAt,
  onGeneratePrompt,
  onPromptChange,
  onPastedResultChange,
  onReviewNotesChange,
  onSaveResult,
  onApplyToEditor,
  applyLabel = 'Terapkan ke Editor',
  geminiLabel = 'Buka Gemini',
  chatGptLabel = 'Buka ChatGPT',
  pastedPlaceholder = 'Tempel hasil keluaran dari ChatGPT atau Gemini di sini, lalu periksa kembali kebenaran fakta dan kesesuaian dengan kelas Anda...',
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);
  const [reviewedChecked, setReviewedChecked] = useState(false);

  const handleCopyPrompt = async () => {
    if (!promptValue.trim()) {
      onNotify('Buat prompt terlebih dahulu sebelum menyalin.', 'warning');
      return;
    }
    try {
      await navigator.clipboard.writeText(promptValue);
      setCopied(true);
      onNotify('Prompt berhasil disalin ke papan klip.', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Salin manual dari kotak prompt di bawah jika peramban membatasi akses clipboard.', 'info');
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-[#102C58]">{title}</h3>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>
        <p className="text-xs font-medium text-slate-500">
          Tanpa API berbayar · Kendali penuh guru
        </p>
      </div>

      {/* Step 1: Generate & Copy Prompt + External AI Links */}
      <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onGeneratePrompt}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0"
          >
            <Wand2 className="h-4 w-4" />
            Buat Prompt
          </button>

          <button
            type="button"
            onClick={handleCopyPrompt}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="h-4 w-4 text-[#16A34A]" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Tersalin' : 'Salin Prompt'}
          </button>

          <a
            href="https://chatgpt.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0"
          >
            {chatGptLabel}
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
          </a>

          <a
            href="https://gemini.google.com/app"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0"
          >
            {geminiLabel}
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
          </a>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            1. Prompt Siap Salin (dapat disesuaikan sebelum disalin)
          </label>
          <textarea
            value={promptValue}
            onChange={(e) => onPromptChange(e.target.value)}
            rows={7}
            placeholder="Klik 'Buat Prompt' untuk menyusun prompt otomatis berdasarkan isian formulir Anda..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/70 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-[#2563EB] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Step 2: Paste, Review & Save AI Result */}
      <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            2. Tempel Hasil AI (Paste AI Result)
          </label>
          <textarea
            value={pastedResult}
            onChange={(e) => onPastedResultChange(e.target.value)}
            rows={6}
            placeholder={pastedPlaceholder}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-800 focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        {onReviewNotesChange && (
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              3. Catatan Tinjauan Guru (Review Result)
            </label>
            <input
              type="text"
              value={reviewNotes}
              onChange={(e) => onReviewNotesChange(e.target.value)}
              placeholder="Contoh: Bagian soal latihan sudah disesuaikan dengan konteks pasar lokal dan tidak ada angka rekaan."
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        )}

        <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={reviewedChecked}
            onChange={(e) => setReviewedChecked(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
          />
          <span>
            Saya telah meninjau hasil AI ini, memastikan tidak ada data pribadi murid, serta tidak ada angka atau kutipan rekaan.
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (!pastedResult.trim()) {
                  onNotify('Tempel hasil AI terlebih dahulu sebelum menyimpan.', 'warning');
                  return;
                }
                if (!reviewedChecked) {
                  onNotify('Centang konfirmasi peninjauan guru terlebih dahulu.', 'warning');
                  return;
                }
                onSaveResult();
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#102C58] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0C2245] focus-visible:outline-2 focus-visible:outline-[#102C58] whitespace-nowrap shrink-0"
            >
              <Save className="h-4 w-4" />
              Simpan Hasil AI
            </button>

            {onApplyToEditor && (
              <button
                type="button"
                onClick={() => {
                  if (!pastedResult.trim()) {
                    onNotify('Belum ada teks hasil AI untuk diterapkan.', 'warning');
                    return;
                  }
                  onApplyToEditor();
                }}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#2563EB] bg-white px-4 py-2 text-sm font-semibold text-[#2563EB] hover:bg-blue-50 whitespace-nowrap shrink-0"
              >
                <FileCheck2 className="h-4 w-4" />
                {applyLabel}
              </button>
            )}
          </div>

          {savedAt && (
            <p className="text-xs text-slate-500 tabular-nums">
              Terakhir disimpan: {new Date(savedAt).toLocaleString('id-ID')}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
