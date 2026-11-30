import type { BackupPayload, StudioProject } from '../types/studio';
import { evaluateArticleWordCount } from './articleUtils';
import { evaluateChildProtection } from './childProtection';

export interface ModuleProgressItem {
  key: 'media' | 'article' | 'carousel' | 'publishing' | 'protection';
  label: string;
  completed: boolean;
  percent: number;
  summary: string;
}

export interface ProjectProgress {
  overallPercent: number;
  completedModules: number;
  totalModules: number;
  modules: ModuleProgressItem[];
}

export interface UrlValidationResult {
  isValidFormat: boolean;
  isGoogleSites: boolean;
  message: string;
}

export function validateExternalUrl(rawUrl: string): UrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      isValidFormat: false,
      isGoogleSites: false,
      message: 'Tautan belum diisi.',
    };
  }

  try {
    const parsed = new URL(trimmed);
    const isHttp = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    if (!isHttp) {
      return {
        isValidFormat: false,
        isGoogleSites: false,
        message: 'Gunakan alamat tautan lengkap dengan https://.',
      };
    }

    const isGoogleSites =
      parsed.hostname === 'sites.google.com' || parsed.hostname.endsWith('.sites.google.com');

    return {
      isValidFormat: true,
      isGoogleSites,
      message: isGoogleSites
        ? 'Format tautan Google Sites valid. Pastikan Anda sudah menekan "Publikasikan" di Google Sites secara manual.'
        : 'Format tautan valid. Validasi format tidak memeriksa status publikasi online secara otomatis.',
    };
  } catch {
    return {
      isValidFormat: false,
      isGoogleSites: false,
      message: 'Format URL tidak valid. Contoh: https://sites.google.com/view/nama-situs-guru',
    };
  }
}

export function calculateProjectProgress(project: StudioProject): ProjectProgress {
  // 1. Learning Media (LK 1)
  const mediaChecks = [
    project.learningMedia.title.trim().length > 0,
    project.learningMedia.learningObjective.trim().length > 0,
    project.learningMedia.studentDifficulties.trim().length > 0,
    project.learningMedia.classroomStrategy.trim().length > 0,
    project.learningMedia.offlineAlternative.trim().length > 0,
    project.learningMedia.inclusiveAdaptation.trim().length > 0,
    project.learningMedia.peerReviewChecklist.some((item) => item.checked),
  ];
  const mediaPercent = Math.round((mediaChecks.filter(Boolean).length / mediaChecks.length) * 100);

  // 2. Article (LK 3 Bagian A)
  const wordEval = evaluateArticleWordCount(project.article.editorText);
  const articleChecks = [
    project.article.workingTitle.trim().length > 0,
    project.article.problem.trim().length > 0,
    project.article.action.trim().length > 0,
    project.article.result.trim().length > 0,
    project.article.reflection.trim().length > 0,
    wordEval.words >= 300 && wordEval.words <= 500,
  ];
  const articlePercent = Math.round(
    (articleChecks.filter(Boolean).length / articleChecks.length) * 100
  );

  // 3. Carousel (5-7 slides filled)
  const validSlides = project.carousel.slides.filter(
    (s) => s.title.trim().length > 0 && s.body.trim().length > 0
  ).length;
  const hasValidSlideCount =
    project.carousel.slides.length >= 5 && project.carousel.slides.length <= 7;
  const carouselPercent = Math.min(
    100,
    Math.round((validSlides / Math.max(project.carousel.slides.length, 5)) * (hasValidSlideCount ? 100 : 75))
  );

  // 4. Publishing Assistant (manual confirmation required, never URL format alone)
  const safetyCheckedCount = project.publishing.safetyChecklist.filter((i) => i.checked).length;
  const pubChecks = [
    validateExternalUrl(project.publishing.googleSiteUrl).isValidFormat,
    project.publishing.sitePublishedConfirmedByTeacher,
    safetyCheckedCount === project.publishing.safetyChecklist.length && safetyCheckedCount > 0,
    project.publishing.pengimbasan.keyTakeaways.trim().length > 0,
  ];
  const publishingPercent = Math.round((pubChecks.filter(Boolean).length / pubChecks.length) * 100);

  // 5. Child Protection Guard
  const combinedText = [
    project.learningMedia.title,
    project.learningMedia.aiPastedResult,
    project.article.editorText,
    ...project.carousel.slides.map((s) => `${s.title} ${s.body}`),
  ].join('\n');
  const guardEval = evaluateChildProtection(combinedText, project.childProtection);
  const totalGuardChecks = 7;
  const doneGuardChecks = totalGuardChecks - guardEval.missingChecklistLabels.length;
  const protectionPercent = Math.round((doneGuardChecks / totalGuardChecks) * 100);

  const modules: ModuleProgressItem[] = [
    {
      key: 'media',
      label: 'Modul 01 · Media (LK 1)',
      completed: mediaPercent >= 85,
      percent: mediaPercent,
      summary: mediaPercent >= 85 ? 'Rancangan lengkap' : `${mediaPercent}% terisi`,
    },
    {
      key: 'article',
      label: 'Modul 04 · Artikel (LK 3)',
      completed: articlePercent === 100,
      percent: articlePercent,
      summary: `${wordEval.words} kata`,
    },
    {
      key: 'carousel',
      label: 'Modul 05 · Carousel',
      completed: carouselPercent === 100 && hasValidSlideCount,
      percent: carouselPercent,
      summary: `${project.carousel.slides.length} halaman`,
    },
    {
      key: 'publishing',
      label: 'Modul 06 · Publikasi',
      completed: publishingPercent === 100,
      percent: publishingPercent,
      summary: project.publishing.sitePublishedConfirmedByTeacher
        ? 'Dikonfirmasi guru'
        : 'Menunggu konfirmasi',
    },
    {
      key: 'protection',
      label: 'Perlindungan Anak',
      completed: guardEval.isReadyForPublication,
      percent: protectionPercent,
      summary: guardEval.isReadyForPublication
        ? 'Terkonfirmasi'
        : `${guardEval.alerts.length} peringatan`,
    },
  ];

  const overallPercent = Math.round(
    modules.reduce((sum, item) => sum + item.percent, 0) / modules.length
  );

  return {
    overallPercent,
    completedModules: modules.filter((m) => m.completed).length,
    totalModules: modules.length,
    modules,
  };
}

export function parseBackupJson(rawJson: string): {
  ok: true;
  projects: StudioProject[];
} | {
  ok: false;
  error: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as Partial<BackupPayload>;
    if (!parsed || !Array.isArray(parsed.projects)) {
      return {
        ok: false,
        error: 'Format berkas JSON tidak dikenali. Pastikan berkas berasal dari ekspor Digital Teacher Studio.',
      };
    }

    const validProjects = parsed.projects.filter(
      (p): p is StudioProject =>
        Boolean(
          p &&
            typeof p.id === 'string' &&
            typeof p.name === 'string' &&
            p.learningMedia &&
            p.article &&
            p.carousel &&
            p.publishing &&
            p.childProtection
        )
    );

    if (validProjects.length === 0) {
      return {
        ok: false,
        error: 'Tidak ditemukan proyek valid di dalam berkas backup JSON.',
      };
    }

    return { ok: true, projects: validProjects };
  } catch {
    return {
      ok: false,
      error: 'Gagal membaca JSON. Pastikan berkas tidak rusak.',
    };
  }
}

export function generateWordScrambleLetters(word: string, seedOffset = 0): string[] {
  const letters = word.toUpperCase().split('');
  if (letters.length <= 1) return letters;
  const copy = [...letters];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = (i * 7 + seedOffset + 3) % (i + 1);
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  if (copy.join('') === letters.join('')) {
    const first = copy.shift()!;
    copy.push(first);
  }
  return copy;
}
