import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Copy,
  Download,
  Edit3,
  FileText,
  FolderPlus,
  Globe,
  Layers,
  MonitorPlay,
  Play,
  Presentation,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { StudioModuleId, StudioProject } from '../../types/studio';
import { downloadTextFile } from '../../utils/download';
import { calculateProjectProgress } from '../../utils/projectUtils';
import { ConfirmModal } from '../shared/ConfirmModal';

interface DashboardViewProps {
  projects: StudioProject[];
  activeProject: StudioProject | null;
  onSelectProject: (projectId: string, openModule?: StudioModuleId) => void;
  onNavigateModule: (moduleId: StudioModuleId) => void;
  onOpenNewProject: () => void;
  onEditProjectMeta: (
    projectId: string,
    meta: { name: string; teacherName: string; schoolName: string }
  ) => Promise<void>;
  onDuplicateProject: (projectId: string) => Promise<StudioProject | null>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onRestoreSample: () => Promise<StudioProject>;
  onExportBackup: () => Promise<unknown>;
  onImportBackup: (rawText: string) => Promise<{ ok: true; count: number } | { ok: false; error: string }>;
  onNotify: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

const MODULE_SHORTCUTS: Array<{
  id: StudioModuleId;
  code: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'media',
    code: 'Modul 01 · LK 1',
    title: 'Learning Media Studio',
    description: 'Rancang media belajar inklusif, alternatif luring, prompt R-T-C-F, dan uji sejawat.',
    icon: BookOpen,
  },
  {
    id: 'classroom',
    code: 'Modul 02 · PID',
    title: 'Interactive Classroom',
    description: 'Papan tulis digital, simulasi pecahan, berhitung, bangun datar, kuis, dan pengatur waktu.',
    icon: Presentation,
  },
  {
    id: 'presentation',
    code: 'Modul 03 · Slide Interaktif',
    title: 'Presentasi Interaktif',
    description: 'Gabungkan LK 1 & PID menjadi slide interaktif, game edukatif kelas, LKPD siswa siap cetak luring (PDF/Word/HTML), dan ekspor presentasi luring.',
    icon: MonitorPlay,
  },
  {
    id: 'article',
    code: 'Modul 04 · LK 3',
    title: 'Article Studio',
    description: 'Tulis artikel praktik baik 300–500 kata dari catatan asli guru dan verifikasi klaim.',
    icon: FileText,
  },
  {
    id: 'carousel',
    code: 'Modul 05 · 1080×1350',
    title: 'Carousel Studio',
    description: 'Ubah praktik baik menjadi 5–7 halaman visual dan ekspor ke PNG, PDF, atau ZIP.',
    icon: Layers,
  },
  {
    id: 'publishing',
    code: 'Modul 06 · Google Sites',
    title: 'Publishing Assistant',
    description: 'Pratinjau halaman, panduan publikasi manual, checklist keamanan, dan rekap self-report.',
    icon: Globe,
  },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  projects,
  activeProject,
  onSelectProject,
  onNavigateModule,
  onOpenNewProject,
  onEditProjectMeta,
  onDuplicateProject,
  onDeleteProject,
  onRestoreSample,
  onExportBackup,
  onImportBackup,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudioProject | null>(null);
  const [editingProject, setEditingProject] = useState<StudioProject | null>(null);
  const [editName, setEditName] = useState('');
  const [editTeacher, setEditTeacher] = useState('');
  const [editSchool, setEditSchool] = useState('');

  const progress = activeProject ? calculateProjectProgress(activeProject) : null;

  const startEdit = (proj: StudioProject) => {
    setEditingProject(proj);
    setEditName(proj.name);
    setEditTeacher(proj.teacherName);
    setEditSchool(proj.schoolName);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject || !editName.trim()) return;
    await onEditProjectMeta(editingProject.id, {
      name: editName,
      teacherName: editTeacher,
      schoolName: editSchool,
    });
    setEditingProject(null);
    onNotify('Informasi proyek berhasil diperbarui.', 'success');
  };

  const handleExportJson = async () => {
    const payload = await onExportBackup();
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      JSON.stringify(payload, null, 2),
      `digital-teacher-studio-backup-${dateStamp}.json`,
      'application/json;charset=utf-8'
    );
    onNotify('Backup seluruh proyek berhasil diunduh (JSON).', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await onImportBackup(text);
    if (res.ok) {
      onNotify(`${res.count} proyek berhasil diimpor dari berkas backup.`, 'success');
    } else {
      onNotify(res.error, 'warning');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      {/* Hero & Active Project Resume Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#2563EB]">
              Komdigi × INOVASI · Kabupaten Lombok Barat
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#102C58] sm:text-3xl">
              Studio Produktivitas Guru SD dan MI
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
              Kelola rancangan media pembelajaran (LK 1), papan interaktif kelas, artikel praktik baik (LK 3), carousel 1080×1350, hingga kesiapan publikasi Google Sites dalam satu ruang kerja luring. Seluruh data tersimpan otomatis di perangkat Anda tanpa perlu masuk akun.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {activeProject && (
              <button
                type="button"
                onClick={() =>
                  onNavigateModule(
                    activeProject.lastVisitedModule === 'dashboard'
                      ? 'media'
                      : activeProject.lastVisitedModule
                  )
                }
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#102C58] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0C2245] whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4 text-[#F5B82E]" />
                Lanjutkan Pekerjaan
              </button>
            )}
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              Ekspor Backup JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Upload className="h-4 w-4" />
              Impor JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
              aria-label="Impor berkas backup JSON"
            />
          </div>
        </div>

        {/* Active Project Progress Tracker */}
        {activeProject && progress && (
          <div className="mt-6 border-t border-slate-100 pt-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-[#102C58]">Proyek Aktif</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeProject.teacherName || 'Guru belum diisi'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeProject.schoolName || 'Sekolah belum diisi'}</span>
                  {activeProject.isSampleIllustrative && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-amber-700">
                        Data Contoh Ilustratif (bukan data nyata)
                      </span>
                    </>
                  )}
                </div>
                <h2 className="mt-1 text-lg font-semibold text-[#102C58]">
                  {activeProject.name}
                </h2>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-2xl font-bold text-[#102C58] tabular-nums">
                  {progress.overallPercent}%
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {progress.completedModules} dari {progress.totalModules} tahap siap
                </p>
              </div>
            </div>

            <div
              className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuenow={progress.overallPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progres proyek aktif"
            >
              <div
                className="h-full rounded-full bg-[#2563EB] transition-all"
                style={{ width: `${progress.overallPercent}%` }}
              />
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {progress.modules.map((m) => (
                <div
                  key={m.key}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-3"
                >
                  <p className="text-xs font-semibold text-slate-700">{m.label}</p>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="text-base font-bold text-[#102C58] tabular-nums">
                      {m.percent}%
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        m.completed ? 'text-[#16A34A]' : 'text-slate-500'
                      }`}
                    >
                      {m.summary}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Studio Modules Grid */}
      <section aria-labelledby="modules-heading">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="modules-heading" className="text-lg font-bold text-[#102C58]">
              Ruang Kerja Modul Pelatihan
            </h2>
            <p className="text-sm text-slate-600">
              Setiap modul saling terhubung dalam proyek yang sama, namun Artikel (LK 3) dan Papan Interaktif dapat langsung digunakan tanpa harus menyelesaikan Media terlebih dahulu.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {MODULE_SHORTCUTS.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigateModule(mod.id)}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-[#2563EB] focus-visible:outline-2 focus-visible:outline-[#2563EB]"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-500">{mod.code}</span>
                    <Icon className="h-5 w-5 text-[#102C58] group-hover:text-[#2563EB]" />
                  </div>
                  <h3 className="mt-2 text-base font-bold text-[#102C58] group-hover:text-[#2563EB]">
                    {mod.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {mod.description}
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB]">
                  Buka Modul
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Project Management List */}
      <section aria-labelledby="projects-heading" className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="projects-heading" className="text-lg font-bold text-[#102C58]">
              Daftar Proyek Tersimpan ({projects.length})
            </h2>
            <p className="text-sm text-slate-600">
              Simpan otomatis aktif di IndexedDB peramban. Duplikasi atau ekspor JSON secara berkala untuk cadangan lintas perangkat.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await onRestoreSample();
                onNotify('Proyek contoh ilustratif berhasil ditambahkan.', 'info');
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Muat Contoh Ilustratif
            </button>
            <button
              type="button"
              onClick={onOpenNewProject}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
            >
              <FolderPlus className="h-4 w-4" />
              Buat Proyek Baru
            </button>
          </div>
        </div>

        {projects.length === 0 ? (
          <div className="mt-6 rounded-lg border border-dashed border-slate-300 p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              Belum ada proyek tersimpan di perangkat ini.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Buat proyek baru untuk mulai mengisi LK 1, LK 3, dan Carousel, atau muat proyek contoh ilustratif.
            </p>
            <button
              type="button"
              onClick={onOpenNewProject}
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Buat Proyek Pertama
            </button>
          </div>
        ) : (
          <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            {projects.map((proj) => {
              const pProgress = calculateProjectProgress(proj);
              const isCurrent = activeProject?.id === proj.id;
              return (
                <div
                  key={proj.id}
                  className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-base font-semibold text-[#102C58]">
                        {proj.name}
                      </h3>
                      {isCurrent && (
                        <span className="text-xs font-semibold text-[#2563EB]">
                          · Sedang Aktif
                        </span>
                      )}
                      {proj.isSampleIllustrative && (
                        <span className="text-xs font-semibold text-amber-700">
                          · Contoh Ilustratif
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                      <span>{proj.teacherName || 'Nama guru belum diisi'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{proj.schoolName || 'Sekolah belum diisi'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Progres {pProgress.overallPercent}%</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Diperbarui {new Date(proj.updatedAt).toLocaleDateString('id-ID')}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onSelectProject(
                          proj.id,
                          proj.lastVisitedModule === 'dashboard' ? 'media' : proj.lastVisitedModule
                        )
                      }
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#102C58] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0C2245] whitespace-nowrap"
                    >
                      Buka
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(proj)}
                      aria-label={`Ubah informasi proyek ${proj.name}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDuplicateProject(proj.id);
                        onNotify(`Proyek "${proj.name}" berhasil diduplikasi.`, 'success');
                      }}
                      aria-label={`Duplikasi proyek ${proj.name}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Duplikasi
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(proj)}
                      aria-label={`Hapus proyek ${proj.name}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Edit Project Modal */}
      {editingProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-project-title"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h3 id="edit-project-title" className="text-lg font-bold text-[#102C58]">
              Ubah Identitas Proyek
            </h3>
            <div className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="edit-proj-name" className="block text-xs font-semibold text-slate-700">
                  Nama Proyek
                </label>
                <input
                  id="edit-proj-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="edit-proj-teacher" className="block text-xs font-semibold text-slate-700">
                  Nama Guru
                </label>
                <input
                  id="edit-proj-teacher"
                  type="text"
                  value={editTeacher}
                  onChange={(e) => setEditTeacher(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="edit-proj-school" className="block text-xs font-semibold text-slate-700">
                  Nama Sekolah / Madrasah (SD/MI)
                </label>
                <input
                  id="edit-proj-school"
                  type="text"
                  value={editSchool}
                  onChange={(e) => setEditSchool(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-10 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Proyek Ini?"
        description={
          deleteTarget
            ? `Proyek "${deleteTarget.name}" beserta seluruh isian LK 1, artikel LK 3, carousel, dan tautan publikasinya akan dihapus dari perangkat ini. Pastikan Anda sudah mengekspor backup JSON jika masih diperlukan.`
            : ''
        }
        confirmLabel="Ya, Hapus Proyek"
        cancelLabel="Batal"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const deletedName = deleteTarget.name;
          await onDeleteProject(deleteTarget.id);
          setDeleteTarget(null);
          onNotify(`Proyek "${deletedName}" telah dihapus.`, 'info');
        }}
      />
    </div>
  );
};
