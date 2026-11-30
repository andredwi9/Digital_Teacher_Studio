import Dexie, { type Table } from 'dexie';
import { createSampleIllustrativeProject } from '../data/sampleData';
import type { BackupPayload, StudioProject } from '../types/studio';

interface AppMetaRecord {
  key: string;
  value: string;
}

class DigitalTeacherStudioDB extends Dexie {
  projects!: Table<StudioProject, string>;
  meta!: Table<AppMetaRecord, string>;

  constructor() {
    super('DigitalTeacherStudioDB');
    this.version(1).stores({
      projects: 'id, updatedAt, name',
      meta: 'key',
    });
  }
}

export const db = new DigitalTeacherStudioDB();

const ACTIVE_PROJECT_KEY = 'activeProjectId';
const SEEDED_KEY = 'seededSampleV1';

export async function initializeStudioDb(): Promise<{
  projects: StudioProject[];
  activeProjectId: string | null;
}> {
  let projects = await db.projects.orderBy('updatedAt').reverse().toArray();
  const seeded = await db.meta.get(SEEDED_KEY);

  if (projects.length === 0 && !seeded) {
    const sample = createSampleIllustrativeProject();
    await db.projects.put(sample);
    await db.meta.put({ key: SEEDED_KEY, value: 'true' });
    await db.meta.put({ key: ACTIVE_PROJECT_KEY, value: sample.id });
    projects = [sample];
    return { projects, activeProjectId: sample.id };
  }

  const savedActive = await db.meta.get(ACTIVE_PROJECT_KEY);
  const activeExists = projects.some((p) => p.id === savedActive?.value);
  const activeProjectId = activeExists ? savedActive!.value : projects[0]?.id ?? null;

  return { projects, activeProjectId };
}

export async function saveProjectToDb(project: StudioProject): Promise<void> {
  await db.projects.put(project);
}

export async function deleteProjectFromDb(projectId: string): Promise<void> {
  await db.projects.delete(projectId);
}

export async function setActiveProjectInDb(projectId: string | null): Promise<void> {
  if (projectId) {
    await db.meta.put({ key: ACTIVE_PROJECT_KEY, value: projectId });
  } else {
    await db.meta.delete(ACTIVE_PROJECT_KEY);
  }
}

export async function exportAllProjectsBackup(): Promise<BackupPayload> {
  const projects = await db.projects.orderBy('updatedAt').reverse().toArray();
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    source: 'Digital Teacher Studio',
    projects,
  };
}

export async function importProjectsIntoDb(incoming: StudioProject[]): Promise<StudioProject[]> {
  const now = new Date().toISOString();
  const existing = await db.projects.toArray();
  const existingIds = new Set(existing.map((p) => p.id));

  const prepared = incoming.map((proj, index) => {
    const needsNewId = existingIds.has(proj.id);
    const id = needsNewId ? `imp-${Date.now()}-${index}` : proj.id;
    return {
      ...proj,
      id,
      name: needsNewId ? `${proj.name} (Impor)` : proj.name,
      updatedAt: now,
    };
  });

  await db.projects.bulkPut(prepared);
  return db.projects.orderBy('updatedAt').reverse().toArray();
}
