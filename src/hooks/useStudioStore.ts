import { useCallback, useEffect, useRef, useState } from 'react';
import { createBlankProject, createSampleIllustrativeProject } from '../data/sampleData';
import {
  deleteProjectFromDb,
  exportAllProjectsBackup,
  importProjectsIntoDb,
  initializeStudioDb,
  saveProjectToDb,
  setActiveProjectInDb,
} from '../db/database';
import type { StudioModuleId, StudioProject } from '../types/studio';
import { parseBackupJson } from '../utils/projectUtils';

export function useStudioStore() {
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<StudioModuleId>('dashboard');
  const [isLoading, setIsLoading] = useState(true);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;
    initializeStudioDb()
      .then(({ projects: loaded, activeProjectId: initialId }) => {
        if (!mounted) return;
        setProjects(loaded);
        setActiveProjectId(initialId);
        setIsLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        const fallback = createSampleIllustrativeProject();
        setProjects([fallback]);
        setActiveProjectId(fallback.id);
        setIsLoading(false);
      });

    return () => {
      mounted = false;
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;

  const schedulePersist = useCallback((updatedProject: StudioProject) => {
    setSaveState('saving');
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveProjectToDb(updatedProject)
        .then(() => {
          setSaveState('saved');
          setLastSavedAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
        })
        .catch(() => {
          setSaveState('idle');
        });
    }, 280);
  }, []);

  const updateActiveProject = useCallback(
    (updater: (prev: StudioProject) => StudioProject) => {
      setProjects((prevList) => {
        const targetId = activeProjectId ?? prevList[0]?.id;
        if (!targetId) return prevList;
        let updatedItem: StudioProject | null = null;
        const nextList = prevList.map((proj) => {
          if (proj.id !== targetId) return proj;
          updatedItem = {
            ...updater(proj),
            updatedAt: new Date().toISOString(),
          };
          return updatedItem;
        });
        if (updatedItem) {
          schedulePersist(updatedItem);
        }
        return nextList;
      });
    },
    [activeProjectId, schedulePersist]
  );

  const selectProject = useCallback((projectId: string, openModule?: StudioModuleId) => {
    setActiveProjectId(projectId);
    setActiveProjectInDb(projectId).catch(() => {});
    if (openModule) {
      setActiveModule(openModule);
    }
  }, []);

  const navigateModule = useCallback(
    (moduleId: StudioModuleId) => {
      setActiveModule(moduleId);
      if (activeProjectId && moduleId !== 'dashboard') {
        setProjects((prev) =>
          prev.map((p) => {
            if (p.id !== activeProjectId) return p;
            const next = { ...p, lastVisitedModule: moduleId };
            saveProjectToDb(next).catch(() => {});
            return next;
          })
        );
      }
    },
    [activeProjectId]
  );

  const createProject = useCallback(
    async (params: { name: string; teacherName: string; schoolName: string }) => {
      const created = createBlankProject(params);
      await saveProjectToDb(created);
      await setActiveProjectInDb(created.id);
      setProjects((prev) => [created, ...prev]);
      setActiveProjectId(created.id);
      setSaveState('saved');
      setLastSavedAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
      return created;
    },
    []
  );

  const updateProjectMeta = useCallback(
    async (projectId: string, meta: { name: string; teacherName: string; schoolName: string }) => {
      let updated: StudioProject | null = null;
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          updated = {
            ...p,
            name: meta.name.trim() || p.name,
            teacherName: meta.teacherName.trim(),
            schoolName: meta.schoolName.trim(),
            publishing: {
              ...p.publishing,
              teacherName: meta.teacherName.trim() || p.publishing.teacherName,
              schoolName: meta.schoolName.trim() || p.publishing.schoolName,
            },
            updatedAt: new Date().toISOString(),
          };
          return updated;
        })
      );
      if (updated) {
        await saveProjectToDb(updated);
      }
    },
    []
  );

  const duplicateProject = useCallback(async (projectId: string) => {
    const source = projects.find((p) => p.id === projectId);
    if (!source) return null;
    const now = new Date().toISOString();
    const copy: StudioProject = {
      ...JSON.parse(JSON.stringify(source)),
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${source.name} (Salinan)`,
      isSampleIllustrative: false,
      createdAt: now,
      updatedAt: now,
    };
    await saveProjectToDb(copy);
    await setActiveProjectInDb(copy.id);
    setProjects((prev) => [copy, ...prev]);
    setActiveProjectId(copy.id);
    return copy;
  }, [projects]);

  const deleteProject = useCallback(
    async (projectId: string) => {
      await deleteProjectFromDb(projectId);
      setProjects((prev) => {
        const remaining = prev.filter((p) => p.id !== projectId);
        if (activeProjectId === projectId) {
          const nextId = remaining[0]?.id ?? null;
          setActiveProjectId(nextId);
          setActiveProjectInDb(nextId).catch(() => {});
        }
        return remaining;
      });
    },
    [activeProjectId]
  );

  const restoreSampleProject = useCallback(async () => {
    const sample = createSampleIllustrativeProject();
    sample.id = `sample-${Date.now()}`;
    await saveProjectToDb(sample);
    await setActiveProjectInDb(sample.id);
    setProjects((prev) => [sample, ...prev]);
    setActiveProjectId(sample.id);
    return sample;
  }, []);

  const exportBackup = useCallback(async () => {
    return exportAllProjectsBackup();
  }, []);

  const importBackupText = useCallback(async (rawText: string) => {
    const parsed = parseBackupJson(rawText);
    if (!parsed.ok) {
      return { ok: false as const, error: parsed.error };
    }
    const allProjects = await importProjectsIntoDb(parsed.projects);
    setProjects(allProjects);
    if (allProjects[0]) {
      setActiveProjectId(allProjects[0].id);
      await setActiveProjectInDb(allProjects[0].id);
    }
    return { ok: true as const, count: parsed.projects.length };
  }, []);

  return {
    projects,
    activeProject,
    activeProjectId: activeProject?.id ?? null,
    activeModule,
    isLoading,
    saveState,
    lastSavedAt,
    selectProject,
    navigateModule,
    updateActiveProject,
    createProject,
    updateProjectMeta,
    duplicateProject,
    deleteProject,
    restoreSampleProject,
    exportBackup,
    importBackupText,
  };
}
