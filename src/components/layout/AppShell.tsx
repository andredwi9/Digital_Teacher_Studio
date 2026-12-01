import React, { useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  FolderKanban,
  Globe,
  Layers,
  Menu,
  MonitorPlay,
  Presentation,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import type { StudioModuleId, StudioProject } from '../../types/studio';

interface AppShellProps {
  activeModule: StudioModuleId;
  onSelectModule: (moduleId: StudioModuleId) => void;
  projects: StudioProject[];
  activeProject: StudioProject | null;
  onSelectProject: (projectId: string) => void;
  onOpenNewProject: () => void;
  saveState: 'idle' | 'saving' | 'saved';
  lastSavedAt: string | null;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: StudioModuleId;
  shortLabel: string;
  label: string;
  code: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'dashboard',
    shortLabel: 'Proyek',
    label: 'Dashboard & Proyek',
    code: 'Beranda',
    icon: FolderKanban,
  },
  {
    id: 'media',
    shortLabel: 'Media',
    label: 'Learning Media Studio',
    code: 'Modul 01 · LK 1',
    icon: BookOpen,
  },
  {
    id: 'classroom',
    shortLabel: 'PID',
    label: 'Interactive Classroom',
    code: 'Modul 02 · PID',
    icon: Presentation,
  },
  {
    id: 'presentation',
    shortLabel: 'Slide',
    label: 'Presentasi Interaktif',
    code: 'Modul 03 · Slide PID',
    icon: MonitorPlay,
  },
  {
    id: 'article',
    shortLabel: 'Artikel',
    label: 'Article Studio',
    code: 'Modul 04 · LK 3',
    icon: FileText,
  },
  {
    id: 'carousel',
    shortLabel: 'Kartu',
    label: 'Carousel Studio',
    code: 'Modul 05 · 1080×1350',
    icon: Layers,
  },
  {
    id: 'publishing',
    shortLabel: 'Sites',
    label: 'Publishing Assistant',
    code: 'Modul 06 · Sites',
    icon: Globe,
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeModule,
  onSelectModule,
  projects,
  activeProject,
  onSelectProject,
  onOpenNewProject,
  saveState,
  lastSavedAt,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showIosInstall, setShowIosInstall] = useState(false);
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  const handleNavClick = (id: StudioModuleId) => {
    onSelectModule(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-slate-200 bg-[#102C58] text-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F5B82E] font-extrabold text-[#102C58]">
            DT
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-white">
              Digital Teacher Studio
            </p>
            <p className="truncate text-[11px] text-slate-300">
              Komdigi × INOVASI
            </p>
          </div>
        </div>

        {/* Active Project Selector */}
        <div className="border-b border-white/10 px-4 py-3.5">
          <label
            htmlFor="sidebar-project-select"
            className="block text-[11px] font-medium text-slate-300"
          >
            Proyek Aktif
          </label>
          <select
            id="sidebar-project-select"
            value={activeProject?.id ?? ''}
            onChange={(e) => onSelectProject(e.target.value)}
            disabled={projects.length === 0}
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/10 px-2.5 py-2 text-xs font-medium text-white focus:border-[#F5B82E] focus:outline-none"
          >
            {projects.length === 0 ? (
              <option value="" className="text-slate-900">
                Belum ada proyek
              </option>
            ) : (
              projects.map((p) => (
                <option key={p.id} value={p.id} className="text-slate-900">
                  {p.name}
                </option>
              ))
            )}
          </select>
        </div>

        {/* Primary Module Navigation */}
        <nav aria-label="Navigasi Modul Utama" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#F5B82E] ${
                  active
                    ? 'bg-[#2563EB] text-white font-semibold'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#F5B82E]' : 'text-slate-300'}`} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm leading-tight">{item.label}</div>
                  <div
                    className={`truncate text-[11px] ${
                      active ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    {item.code}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: PWA Install & Program Credit */}
        <div className="border-t border-white/10 p-4 space-y-3">
          {!isInstalled && (isInstallable || isIOS) && (
            <button
              type="button"
              onClick={() => {
                if (isInstallable) {
                  void install();
                } else if (isIOS) {
                  setShowIosInstall(true);
                }
              }}
              className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#F5B82E] px-3 py-2 text-xs font-bold text-[#102C58] hover:bg-[#E0A21A] whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              Pasang Aplikasi (PWA)
            </button>
          )}
          <div className="text-[11px] leading-relaxed text-slate-300">
            <p className="font-semibold text-white">Komdigi × INOVASI</p>
            <p>Pelatihan Guru Inti SD & MI · Kabupaten Lombok Barat</p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu Navigasi">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-[#102C58] text-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
              <span className="text-sm font-bold text-white">Digital Teacher Studio</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-white/10 px-4 py-3">
              <label htmlFor="mobile-project-select" className="block text-[11px] text-slate-300">
                Proyek Aktif
              </label>
              <select
                id="mobile-project-select"
                value={activeProject?.id ?? ''}
                onChange={(e) => onSelectProject(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/10 px-2.5 py-2 text-xs font-medium text-white"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="text-slate-900">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left ${
                      active
                        ? 'bg-[#2563EB] text-white font-semibold'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate text-sm">{item.label}</div>
                      <div className="truncate text-[11px] text-slate-300">{item.code}</div>
                    </div>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-white/10 p-4 text-[11px] text-slate-300">
              Komdigi × INOVASI · Kabupaten Lombok Barat
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-[264px]">
        {/* Top Bar (Contextual Breadcrumb + Single Primary CTA) */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#102C58]">
                <span className="truncate">{currentNav.label}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="truncate max-w-[180px] sm:max-w-[320px]">
                  {activeProject ? activeProject.name : 'Belum ada proyek terpilih'}
                </span>
                {saveState === 'saving' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap text-[#2563EB]">Menyimpan lokal…</span>
                  </>
                )}
                {saveState === 'saved' && lastSavedAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap text-[#16A34A] tabular-nums">
                      Tersimpan {lastSavedAt}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={() => {
                  if (isInstallable) {
                    void install();
                  } else {
                    setShowIosInstall(true);
                  }
                }}
                className="hidden min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#102C58] hover:bg-slate-50 sm:inline-flex lg:hidden whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                Pasang PWA
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNewProject}
              className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0"
            >
              Proyek Baru
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (Compact <= 60px, < 15% mobile sticky cap with topbar) */}
      <nav
        aria-label="Navigasi Cepat Mobile"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-7 border-t border-slate-200 bg-white lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-medium ${
                active ? 'text-[#2563EB]' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Offline Connectivity Indicator (Only rendered when actually offline) */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-16 left-4 z-40 flex items-center gap-2 rounded-lg bg-[#102C58] px-3.5 py-2 text-xs font-medium text-white shadow-lg lg:bottom-4 lg:left-[280px]"
        >
          <WifiOff className="h-3.5 w-3.5 text-[#F5B82E]" />
          Mode Luring — Seluruh data tetap tersimpan lokal di perangkat Anda.
        </div>
      )}

      {/* iOS Safari Install Instructions Dialog */}
      {showIosInstall && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 id="ios-install-title" className="text-base font-semibold text-[#102C58]">
              Pasang di iPhone / iPad
            </h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-600">
              <li>Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah Safari.</li>
              <li>Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
              <li>Ketuk <strong>Tambah</strong> agar aplikasi dapat dibuka penuh secara luring.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosInstall(false)}
              className="mt-5 min-h-10 w-full rounded-lg bg-[#102C58] py-2 text-sm font-semibold text-white hover:bg-[#0C2245]"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
