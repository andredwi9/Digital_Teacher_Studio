import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { DashboardView } from './components/dashboard/DashboardView';
import { AppShell } from './components/layout/AppShell';
import { ArticleStudio } from './components/modules/ArticleStudio';
import { CarouselStudio } from './components/modules/CarouselStudio';
import { InteractiveClassroom } from './components/modules/InteractiveClassroom';
import { InteractivePresentationStudio } from './components/modules/InteractivePresentationStudio';
import { LearningMediaStudio } from './components/modules/LearningMediaStudio';
import { PublishingAssistant } from './components/modules/PublishingAssistant';
import { ToastNotice, type ToastMessage } from './components/shared/ToastNotice';
import { useStudioStore } from './hooks/useStudioStore';

export default function App() {
  const store = useStudioStore();
  const [newProjectModalOpen, setNewProjectModalOpen] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjTeacher, setNewProjTeacher] = useState('');
  const [newProjSchool, setNewProjSchool] = useState('');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [store.activeModule]);

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text, type });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3800);
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName.trim()) {
      notify('Nama proyek wajib diisi.', 'warning');
      return;
    }
    await store.createProject({
      name: newProjName,
      teacherName: newProjTeacher,
      schoolName: newProjSchool,
    });
    setNewProjName('');
    setNewProjTeacher('');
    setNewProjSchool('');
    setNewProjectModalOpen(false);
    notify('Proyek baru berhasil dibuat dan disimpan di perangkat Anda.', 'success');
  };

  if (store.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-[#102C58]">Memuat Digital Teacher Studio…</p>
          <p className="mt-1 text-xs text-slate-500">
            Menyiapkan penyimpanan lokal IndexedDB perangkat Anda.
          </p>
        </div>
      </div>
    );
  }

  const renderModule = () => {
    if (store.activeModule === 'dashboard') {
      return (
        <DashboardView
          projects={store.projects}
          activeProject={store.activeProject}
          onSelectProject={store.selectProject}
          onNavigateModule={store.navigateModule}
          onOpenNewProject={() => setNewProjectModalOpen(true)}
          onEditProjectMeta={store.updateProjectMeta}
          onDuplicateProject={store.duplicateProject}
          onDeleteProject={store.deleteProject}
          onRestoreSample={store.restoreSampleProject}
          onExportBackup={store.exportBackup}
          onImportBackup={store.importBackupText}
          onNotify={notify}
        />
      );
    }

    if (store.activeModule === 'classroom') {
      return (
        <InteractiveClassroom
          project={store.activeProject}
          onUpdateProject={store.updateActiveProject}
          onOpenMediaStudio={() => store.navigateModule('media')}
          onOpenPresentation={() => store.navigateModule('presentation')}
          onNotify={notify}
        />
      );
    }

    if (!store.activeProject) {
      return (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h2 className="text-lg font-bold text-[#102C58]">Belum Ada Proyek Aktif</h2>
          <p className="mt-2 text-sm text-slate-600">
            Buat proyek baru atau muat proyek contoh ilustratif untuk mulai menggunakan modul ini.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setNewProjectModalOpen(true)}
              className="min-h-10 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Buat Proyek Baru
            </button>
            <button
              type="button"
              onClick={async () => {
                await store.restoreSampleProject();
                notify('Proyek contoh ilustratif dimuat.', 'info');
              }}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Muat Contoh Ilustratif
            </button>
          </div>
        </div>
      );
    }

    if (store.activeModule === 'media') {
      return (
        <LearningMediaStudio
          project={store.activeProject}
          onUpdateProject={store.updateActiveProject}
          onOpenClassroom={() => store.navigateModule('classroom')}
          onOpenPresentation={() => store.navigateModule('presentation')}
          onNotify={notify}
        />
      );
    }

    if (store.activeModule === 'presentation') {
      return (
        <InteractivePresentationStudio
          project={store.activeProject}
          onOpenMediaStudio={() => store.navigateModule('media')}
          onOpenClassroom={() => store.navigateModule('classroom')}
          onNotify={notify}
        />
      );
    }

    if (store.activeModule === 'article') {
      return (
        <ArticleStudio
          project={store.activeProject}
          onUpdateProject={store.updateActiveProject}
          onSendToCarousel={() => store.navigateModule('carousel')}
          onNotify={notify}
        />
      );
    }

    if (store.activeModule === 'carousel') {
      return (
        <CarouselStudio
          project={store.activeProject}
          onUpdateProject={store.updateActiveProject}
          onNotify={notify}
        />
      );
    }

    return (
      <PublishingAssistant
        project={store.activeProject}
        onUpdateProject={store.updateActiveProject}
        onNotify={notify}
      />
    );
  };

  return (
    <>
      <AppShell
        activeModule={store.activeModule}
        onSelectModule={store.navigateModule}
        projects={store.projects}
        activeProject={store.activeProject}
        onSelectProject={(id) => store.selectProject(id)}
        onOpenNewProject={() => setNewProjectModalOpen(true)}
        saveState={store.saveState}
        lastSavedAt={store.lastSavedAt}
      >
        {renderModule()}
      </AppShell>

      {/* New Project Modal */}
      {newProjectModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-project-modal-title"
        >
          <form
            onSubmit={handleCreateProject}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="new-project-modal-title" className="text-lg font-bold text-[#102C58]">
                  Buat Proyek Baru
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Satu proyek menghubungkan LK 1, LK 3, Carousel, dan Tautan Publikasi Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewProjectModalOpen(false)}
                aria-label="Tutup dialog buat proyek"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="new-proj-name" className="block text-xs font-semibold text-slate-700">
                  Nama Proyek Praktik Baik <span className="text-red-600">*</span>
                </label>
                <input
                  id="new-proj-name"
                  type="text"
                  required
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder="Contoh: Kartu Cerita Literasi Kelas 3 SD"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="new-proj-teacher" className="block text-xs font-semibold text-slate-700">
                  Nama Guru
                </label>
                <input
                  id="new-proj-teacher"
                  type="text"
                  value={newProjTeacher}
                  onChange={(e) => setNewProjTeacher(e.target.value)}
                  placeholder="Contoh: Ibu Rina Wati, S.Pd."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="new-proj-school" className="block text-xs font-semibold text-slate-700">
                  Satuan Pendidikan (SD / MI)
                </label>
                <input
                  id="new-proj-school"
                  type="text"
                  value={newProjSchool}
                  onChange={(e) => setNewProjSchool(e.target.value)}
                  placeholder="Contoh: SDN 1 Gerung / MI Nw Kuripan"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setNewProjectModalOpen(false)}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-10 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Buat Proyek
              </button>
            </div>
          </form>
        </div>
      )}

      <ToastNotice toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
