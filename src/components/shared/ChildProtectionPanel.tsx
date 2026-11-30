import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ChildProtectionChecklist } from '../../types/studio';
import {
  evaluateChildProtection,
  getChildProtectionLabels,
} from '../../utils/childProtection';

interface ChildProtectionPanelProps {
  contentToScan: string;
  checklist: ChildProtectionChecklist;
  onChangeChecklist: (next: ChildProtectionChecklist) => void;
  compact?: boolean;
}

export const ChildProtectionPanel: React.FC<ChildProtectionPanelProps> = ({
  contentToScan,
  checklist,
  onChangeChecklist,
  compact = false,
}) => {
  const result = evaluateChildProtection(contentToScan, checklist);
  const labels = getChildProtectionLabels();

  const toggleField = (
    key: keyof Omit<ChildProtectionChecklist, 'confirmedByName' | 'confirmedAt'>
  ) => {
    const nextValue = !checklist[key];
    const next: ChildProtectionChecklist = {
      ...checklist,
      [key]: nextValue,
      confirmedAt:
        key === 'humanFinalConfirmation'
          ? nextValue
            ? new Date().toISOString()
            : null
          : checklist.confirmedAt,
    };
    onChangeChecklist(next);
  };

  const sixPointKeys: Array<
    keyof Omit<
      ChildProtectionChecklist,
      'confirmedByName' | 'confirmedAt' | 'humanFinalConfirmation'
    >
  > = [
    'noPersonalStudentData',
    'photoVideoConsentObtained',
    'noSensitiveInfo',
    'visualAppropriatenessChecked',
    'claimsAccuracyVerified',
    'responsibleAiUsageChecked',
  ];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          {result.isReadyForPublication ? (
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" />
          ) : (
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          )}
          <div>
            <h3 className="text-base font-semibold text-[#102C58]">
              Child Protection Guard — Perlindungan Anak & Etika Konten
            </h3>
            <p className="mt-0.5 text-sm text-slate-600">
              Deteksi otomatis hanya berfungsi sebagai pemberi peringatan awal, bukan jaminan keamanan. Peninjauan dan konfirmasi guru tetap wajib dilakukan.
            </p>
          </div>
        </div>

        <div className="shrink-0 text-xs font-semibold">
          {result.isReadyForPublication ? (
            <span className="inline-flex items-center gap-1.5 text-[#16A34A]">
              <CheckCircle2 className="h-4 w-4" />
              Terkonfirmasi Siap Publikasi
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <AlertTriangle className="h-4 w-4" />
              Perlu Peninjauan Guru
            </span>
          )}
        </div>
      </div>

      {/* Automatic Scan Warnings */}
      <div className="mt-4 border-t border-slate-100 pt-4">
        <p className="text-xs font-semibold text-slate-700">
          Hasil Pemindaian Otomatis ({result.alerts.length} peringatan terdeteksi)
        </p>

        {result.alerts.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            Tidak ditemukan pola nomor kontak, NISN/NIK, email, atau placeholder AI yang mencolok pada teks saat ini. Tetap periksa foto, dokumen pendukung, dan ketepatan isi secara manual.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-amber-200 bg-amber-50/50">
            {result.alerts.map((alert) => (
              <li key={alert.id} className="p-3.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span
                    className={
                      alert.severity === 'tinggi' ? 'text-red-700' : 'text-amber-700'
                    }
                  >
                    {alert.severity === 'tinggi' ? 'Peringatan Tinggi' : 'Pengingat'}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="text-slate-700">{alert.category}</span>
                  {alert.excerpt && (
                    <>
                      <span aria-hidden="true" className="text-slate-400">
                        ·
                      </span>
                      <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-slate-800">
                        {alert.excerpt}
                      </code>
                    </>
                  )}
                </div>
                <p className="mt-1 text-sm font-medium text-slate-800">{alert.message}</p>
                <p className="mt-0.5 text-xs text-slate-600">{alert.recommendation}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 6-Point Manual Checklist + Human Confirmation */}
      {!compact && (
        <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
          <p className="text-xs font-semibold text-slate-700">
            Daftar Periksa Perlindungan Anak (6 Aspek Wajib)
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {sixPointKeys.map((key) => (
              <label
                key={key}
                className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 p-3 text-sm text-slate-700 hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={checklist[key]}
                  onChange={() => toggleField(key)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                />
                <span className="leading-snug">{labels[key]}</span>
              </label>
            ))}
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
              <div>
                <label
                  htmlFor="cpg-teacher-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Nama Guru Peninjau (Konfirmasi Manusia)
                </label>
                <input
                  id="cpg-teacher-name"
                  type="text"
                  value={checklist.confirmedByName}
                  onChange={(e) =>
                    onChangeChecklist({
                      ...checklist,
                      confirmedByName: e.target.value,
                    })
                  }
                  placeholder="Tulis nama lengkap Anda sebagai penanggung jawab"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 py-2 text-sm font-medium text-[#102C58]">
                <input
                  type="checkbox"
                  checked={checklist.humanFinalConfirmation}
                  onChange={() => toggleField('humanFinalConfirmation')}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#16A34A] focus:ring-[#16A34A]"
                />
                <span>
                  Saya menyatakan konten telah diperiksa secara manusiawi dan siap dilanjutkan ke tahap publikasi.
                </span>
              </label>
            </div>
            {checklist.confirmedAt && checklist.humanFinalConfirmation && (
              <p className="mt-2 text-xs text-slate-500 tabular-nums">
                Dikonfirmasi pada {new Date(checklist.confirmedAt).toLocaleString('id-ID')}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
