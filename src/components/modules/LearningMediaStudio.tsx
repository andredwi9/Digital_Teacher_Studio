import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Code2,
  Download,
  ExternalLink,
  Eye,
  Link2,
  Loader2,
  MonitorPlay,
  Plus,
  Presentation,
  RefreshCw,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  GradeLevel,
  LearningFocus,
  LearningMediaData,
  MediaResourceLink,
  MediaType,
  SchoolLevel,
  StudioProject,
} from '../../types/studio';
import { downloadTextFile, sanitizeFilename } from '../../utils/download';
import { validateExternalUrl } from '../../utils/projectUtils';
import {
  buildRtcfMediaPrompt,
  extractHtmlMiniAppCode,
  type MediaPromptMode,
} from '../../utils/prompts';
import { AIWorkflowPanel } from '../shared/AIWorkflowPanel';
import { ChildProtectionPanel } from '../shared/ChildProtectionPanel';

import { deriveClassroomDataFromMedia, isClassroomOutOfSync } from '../../utils/classroomSync';
import {
  generateLocalLk1Autofill,
  generateLocalTemplateBlocks,
  isDefaultOrEmptyTemplateBlocks,
  safeParseJsonResponse,
} from '../../utils/lk1AutofillFallback';

interface LearningMediaStudioProps {
  project: StudioProject;
  onUpdateProject: (updater: (prev: StudioProject) => StudioProject) => void;
  onOpenClassroom?: () => void;
  onOpenPresentation?: () => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

const FOCUSES: LearningFocus[] = ['Literasi', 'Numerasi', 'Karakter'];
const GRADES: GradeLevel[] = [1, 2, 3, 4, 5, 6];
const MEDIA_TYPES: MediaType[] = [
  'Slide Interaktif PID',
  'Kartu Baca & Flashcard Digital',
  'Lembar Kerja Interaktif',
  'Kuis Formatif Digital',
  'Simulasi Visual Numerasi',
  'Cerita Bergambar Kontekstual',
];

interface Lk1AutofillResponse {
  classroomStrategy?: string;
  offlineAlternative?: string;
  inclusiveAdaptation?: string;
  pelitaLobarLink?: string;
  bsanLink?: string;
  error?: string;
}

export const LearningMediaStudio: React.FC<LearningMediaStudioProps> = ({
  project,
  onUpdateProject,
  onOpenClassroom,
  onOpenPresentation,
  onNotify,
}) => {
  const media = project.learningMedia;
  const [activeTab, setActiveTab] = useState<'lk1' | 'ai' | 'template' | 'review'>('lk1');
  const [previewTemplate, setPreviewTemplate] = useState(false);

  // AI Autofill state for the 5 LK 1 pedagogical fields
  const [autoFillEnabled, setAutoFillEnabled] = useState(true);
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [autoFillError, setAutoFillError] = useState<string | null>(null);
  const [autoFillInfo, setAutoFillInfo] = useState<string | null>(null);
  const lastAutoKeyRef = useRef<string>('');
  const mediaRef = useRef(media);
  mediaRef.current = media;

  // Template Editor Auto-fill state
  const [templateAutoFillEnabled, setTemplateAutoFillEnabled] = useState(true);
  const [isTemplateFilling, setIsTemplateFilling] = useState(false);
  const [templateFillInfo, setTemplateFillInfo] = useState<string | null>(null);
  const lastTemplateAutoKeyRef = useRef<string>('');

  // Mini App Prompt mode & sandbox preview state
  const [promptMode, setPromptMode] = useState<MediaPromptMode>('mini-app-canvas');
  const [showMiniAppPreview, setShowMiniAppPreview] = useState(false);

  // Add link state
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkCategory, setNewLinkCategory] = useState<MediaResourceLink['category']>('Media');
  const [newLinkNotes, setNewLinkNotes] = useState('');
  const [newCriterion, setNewCriterion] = useState('');

  const updateMedia = useCallback(
    (patch: Partial<LearningMediaData>) => {
      onUpdateProject((prev) => ({
        ...prev,
        learningMedia: {
          ...prev.learningMedia,
          ...patch,
        },
      }));
    },
    [onUpdateProject]
  );

  const toggleFocus = (focus: LearningFocus) => {
    const exists = media.focuses.includes(focus);
    const next = exists
      ? media.focuses.filter((f) => f !== focus)
      : [...media.focuses, focus];
    updateMedia({ focuses: next.length > 0 ? next : [focus] });
  };

  const runLk1AiAutofill = useCallback(
    async (options?: { overwriteExisting?: boolean; silent?: boolean }) => {
      const current = mediaRef.current;
      const hasCoreInput =
        current.title.trim().length >= 3 ||
        current.subjectTopic.trim().length >= 3 ||
        current.learningObjective.trim().length >= 5;

      if (!hasCoreInput) {
        if (!options?.silent) {
          onNotify(
            'Isi minimal Judul Media, Topik Materi, atau Tujuan Pembelajaran terlebih dahulu.',
            'warning'
          );
        }
        return;
      }

      setIsAutoFilling(true);
      setAutoFillError(null);

      const applyAutofillFields = (
        fields: Lk1AutofillResponse,
        source: 'ai' | 'local',
        fallbackReason?: string
      ) => {
        const overwrite = options?.overwriteExisting ?? true;
        const latest = mediaRef.current;
        const patch: Partial<LearningMediaData> = {};

        if (fields.classroomStrategy && (overwrite || !latest.classroomStrategy.trim())) {
          patch.classroomStrategy = fields.classroomStrategy;
        }
        if (fields.offlineAlternative && (overwrite || !latest.offlineAlternative.trim())) {
          patch.offlineAlternative = fields.offlineAlternative;
        }
        if (fields.inclusiveAdaptation && (overwrite || !latest.inclusiveAdaptation.trim())) {
          patch.inclusiveAdaptation = fields.inclusiveAdaptation;
        }
        if (fields.pelitaLobarLink && (overwrite || !latest.pelitaLobarLink.trim())) {
          patch.pelitaLobarLink = fields.pelitaLobarLink;
        }
        if (fields.bsanLink && (overwrite || !latest.bsanLink.trim())) {
          patch.bsanLink = fields.bsanLink;
        }

        const mergedMedia = { ...latest, ...patch };
        if (isDefaultOrEmptyTemplateBlocks(latest.templateBlocks)) {
          patch.templateBlocks = generateLocalTemplateBlocks(mergedMedia);
        }
        patch.rtcfPrompt = buildRtcfMediaPrompt(
          { ...mergedMedia, ...(patch.templateBlocks ? { templateBlocks: patch.templateBlocks } : {}) },
          promptMode
        );
        updateMedia(patch);

        if (source === 'ai') {
          setAutoFillInfo(
            'Kelima kolom berhasil diisi otomatis dengan bantuan AI. Bapak/Ibu tetap dapat menyunting setiap kolom sesuai kondisi kelas.'
          );
          if (!options?.silent) {
            onNotify(
              'Strategi kelas, alternatif luring, inklusif, PELITA LOBAR, dan BSAN terisi otomatis dengan AI.',
              'success'
            );
          }
        } else {
          const infoMessage = fallbackReason
            ? `${fallbackReason} Kelima kolom tetap diisi otomatis menggunakan penyusun cerdas luring dan bebas Bapak/Ibu sesuaikan.`
            : 'Kelima kolom diisi otomatis menggunakan penyusun cerdas luring (tanpa koneksi server AI) dan bebas Bapak/Ibu sesuaikan.';
          setAutoFillInfo(infoMessage);
          if (!options?.silent) {
            onNotify(
              'Kelima kolom LK 1 berhasil diisi otomatis (mode cerdas luring) dan siap disesuaikan.',
              'success'
            );
          }
        }
      };

      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          applyAutofillFields(generateLocalLk1Autofill(current), 'local', 'Perangkat sedang dalam mode luring.');
          return;
        }

        const response = await fetch('/api/lk1-autofill', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: current.title,
            schoolLevel: current.schoolLevel,
            grade: current.grade,
            focuses: current.focuses,
            subjectTopic: current.subjectTopic,
            learningObjective: current.learningObjective,
            studentDifficulties: current.studentDifficulties,
            mediaType: current.mediaType,
          }),
        });

        const parsed = await safeParseJsonResponse<Lk1AutofillResponse>(response);
        const data = parsed.data;
        const hasAiFields = Boolean(
          data &&
            (data.classroomStrategy ||
              data.offlineAlternative ||
              data.inclusiveAdaptation ||
              data.pelitaLobarLink ||
              data.bsanLink)
        );

        if (parsed.ok && parsed.isJson && data && hasAiFields) {
          applyAutofillFields(data, 'ai');
          return;
        }

        const reason =
          parsed.status === 429
            ? 'Kuota server AI sedang padat sementara.'
            : !parsed.isJson || parsed.status === 404 || parsed.status === 405
            ? 'Mode pratinjau statis/luring aktif (server AI tidak tersedia di alamat ini).'
            : data?.error || 'Layanan server AI belum dapat dijangkau.';

        applyAutofillFields(generateLocalLk1Autofill(current), 'local', reason);
      } catch {
        applyAutofillFields(
          generateLocalLk1Autofill(current),
          'local',
          'Koneksi ke server AI sedang tidak tersedia.'
        );
      } finally {
        setIsAutoFilling(false);
      }
    },
    [onNotify, promptMode, updateMedia]
  );

  // Automatic AI autofill when teacher fills core Bagian A fields and Bagian B is still empty
  useEffect(() => {
    if (!autoFillEnabled || isAutoFilling) return;

    const allFiveEmpty =
      !media.classroomStrategy.trim() &&
      !media.offlineAlternative.trim() &&
      !media.inclusiveAdaptation.trim() &&
      !media.pelitaLobarLink.trim() &&
      !media.bsanLink.trim();

    if (!allFiveEmpty) return;

    const readyForAuto =
      (media.title.trim().length >= 5 || media.subjectTopic.trim().length >= 5) &&
      media.learningObjective.trim().length >= 12;

    if (!readyForAuto) return;

    const signature = [
      project.id,
      media.title.trim(),
      media.subjectTopic.trim(),
      media.learningObjective.trim(),
      media.studentDifficulties.trim(),
      media.schoolLevel,
      media.grade,
      media.mediaType,
    ].join('|');

    if (lastAutoKeyRef.current === signature) return;

    const timer = window.setTimeout(() => {
      lastAutoKeyRef.current = signature;
      void runLk1AiAutofill({ overwriteExisting: false, silent: false });
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [
    autoFillEnabled,
    isAutoFilling,
    media.bsanLink,
    media.classroomStrategy,
    media.grade,
    media.inclusiveAdaptation,
    media.learningObjective,
    media.mediaType,
    media.offlineAlternative,
    media.pelitaLobarLink,
    media.schoolLevel,
    media.studentDifficulties,
    media.subjectTopic,
    media.title,
    project.id,
    runLk1AiAutofill,
  ]);

  const runTemplateAutofill = useCallback(
    async (options?: {
      overwriteExisting?: boolean;
      silent?: boolean;
      templateNameOverride?: LearningMediaData['templateName'];
    }) => {
      const current = mediaRef.current;
      const effectiveTemplate = options?.templateNameOverride ?? current.templateName;
      const hasCoreInput =
        current.title.trim().length >= 3 ||
        current.subjectTopic.trim().length >= 3 ||
        current.learningObjective.trim().length >= 5;

      if (!hasCoreInput) {
        if (!options?.silent) {
          onNotify(
            'Isi minimal Judul Media, Topik Materi, atau Tujuan Pembelajaran di LK 1 terlebih dahulu.',
            'warning'
          );
        }
        return;
      }

      const overwrite = options?.overwriteExisting ?? true;
      if (!overwrite && !isDefaultOrEmptyTemplateBlocks(current.templateBlocks)) {
        return;
      }

      setIsTemplateFilling(true);

      const applyBlocks = (
        blocks: LearningMediaData['templateBlocks'],
        source: 'ai' | 'local',
        fallbackReason?: string
      ) => {
        const latest = mediaRef.current;
        const nextMedia: LearningMediaData = {
          ...latest,
          templateName: effectiveTemplate,
          templateBlocks: blocks,
        };
        const derivedClassroom = deriveClassroomDataFromMedia(nextMedia);
        const customCards = (project.interactiveClassroom?.flashcards ?? []).filter((c) =>
          c.id.startsWith('fc-custom-')
        );

        onUpdateProject((prev) => ({
          ...prev,
          learningMedia: {
            ...prev.learningMedia,
            templateName: effectiveTemplate,
            templateBlocks: blocks,
          },
          interactiveClassroom: {
            ...derivedClassroom,
            flashcards: [...derivedClassroom.flashcards, ...customCards],
          },
        }));

        if (source === 'ai') {
          setTemplateFillInfo(
            `4 bagian template "${effectiveTemplate}" diisi otomatis oleh AI dari LK 1 dan otomatis tersinkron ke Presentasi, Game Edukatif, serta LKPD Luring.`
          );
          if (!options?.silent) {
            onNotify(
              `Editor Template Media ("${effectiveTemplate}") berhasil diisi otomatis dengan AI dan disinkronkan.`,
              'success'
            );
          }
        } else {
          setTemplateFillInfo(
            fallbackReason
              ? `${fallbackReason} 4 bagian template "${effectiveTemplate}" disusun otomatis dari LK 1 (mode cerdas luring) dan bebas disunting.`
              : `4 bagian template "${effectiveTemplate}" terisi otomatis dari LK 1 dan otomatis tersinkron ke Presentasi, Game Edukatif, serta LKPD Luring.`
          );
          if (!options?.silent) {
            onNotify(
              `Editor Template Media ("${effectiveTemplate}") berhasil diisi otomatis dari LK 1 dan siap disunting.`,
              'success'
            );
          }
        }
      };

      try {
        const targetMedia = { ...current, templateName: effectiveTemplate };
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          applyBlocks(
            generateLocalTemplateBlocks(targetMedia),
            'local',
            'Perangkat sedang dalam mode luring.'
          );
          return;
        }

        const response = await fetch('/api/template-autofill', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: current.title,
            schoolLevel: current.schoolLevel,
            grade: current.grade,
            focuses: current.focuses,
            subjectTopic: current.subjectTopic,
            learningObjective: current.learningObjective,
            studentDifficulties: current.studentDifficulties,
            mediaType: current.mediaType,
            templateName: effectiveTemplate,
            classroomStrategy: current.classroomStrategy,
            offlineAlternative: current.offlineAlternative,
            inclusiveAdaptation: current.inclusiveAdaptation,
            pelitaLobarLink: current.pelitaLobarLink,
            bsanLink: current.bsanLink,
          }),
        });

        const parsed = await safeParseJsonResponse<{
          blocks?: LearningMediaData['templateBlocks'];
          error?: string;
        }>(response);

        if (
          parsed.ok &&
          parsed.isJson &&
          Array.isArray(parsed.data?.blocks) &&
          parsed.data.blocks.length > 0
        ) {
          applyBlocks(parsed.data.blocks, 'ai');
          return;
        }

        const reason =
          parsed.status === 429
            ? 'Kuota server AI sedang padat sementara.'
            : !parsed.isJson || parsed.status === 404 || parsed.status === 405
            ? 'Mode cerdas luring aktif.'
            : 'Mode cerdas luring otomatis digunakan.';
        applyBlocks(generateLocalTemplateBlocks(targetMedia), 'local', reason);
      } catch {
        applyBlocks(
          generateLocalTemplateBlocks({ ...current, templateName: effectiveTemplate }),
          'local',
          'Koneksi ke server AI sedang tidak tersedia.'
        );
      } finally {
        setIsTemplateFilling(false);
      }
    },
    [onNotify, onUpdateProject, project.interactiveClassroom?.flashcards]
  );

  // Automatically populate Editor Template Media when opening Tab 3 if blocks are still default/empty
  useEffect(() => {
    if (activeTab !== 'template' || !templateAutoFillEnabled || isTemplateFilling) return;
    if (!isDefaultOrEmptyTemplateBlocks(media.templateBlocks)) return;

    const hasCoreInput =
      media.title.trim().length >= 3 ||
      media.subjectTopic.trim().length >= 3 ||
      media.learningObjective.trim().length >= 5;
    if (!hasCoreInput) return;

    const sig = `${project.id}|${media.title}|${media.subjectTopic}|${media.templateName}`;
    if (lastTemplateAutoKeyRef.current === sig) return;
    lastTemplateAutoKeyRef.current = sig;

    void runTemplateAutofill({ overwriteExisting: false, silent: true });
  }, [
    activeTab,
    isTemplateFilling,
    media.learningObjective,
    media.subjectTopic,
    media.templateBlocks,
    media.templateName,
    media.title,
    project.id,
    runTemplateAutofill,
    templateAutoFillEnabled,
  ]);

  const handleGeneratePrompt = (modeOverride?: MediaPromptMode) => {
    const chosenMode = modeOverride ?? promptMode;
    const prompt = buildRtcfMediaPrompt(media, chosenMode);
    updateMedia({ rtcfPrompt: prompt });
    onNotify(
      chosenMode === 'mini-app-canvas'
        ? 'Prompt R-T-C-F Mini App (siap Gemini Canvas / ChatGPT) berhasil disusun.'
        : 'Prompt R-T-C-F draf konten media berhasil disusun.',
      'success'
    );
  };

  const detectedMiniAppHtml = useMemo(
    () => extractHtmlMiniAppCode(media.aiPastedResult),
    [media.aiPastedResult]
  );

  const handleDownloadMiniAppHtml = () => {
    if (!detectedMiniAppHtml) return;
    downloadTextFile(
      detectedMiniAppHtml,
      `${sanitizeFilename(media.title || project.name, 'mini-app-belajar')}.html`,
      'text/html;charset=utf-8'
    );
    onNotify('Mini App HTML luring berhasil diunduh dan siap dibuka langsung di browser/PID.', 'success');
  };

  const handleSyncAndOpenClassroom = () => {
    const derived = deriveClassroomDataFromMedia(media);
    onUpdateProject((prev) => ({
      ...prev,
      interactiveClassroom: derived,
    }));
    onNotify(
      'Interactive Classroom (PID) telah diperbarui otomatis dari isian LK 1 Anda.',
      'success'
    );
    onOpenClassroom?.();
  };

  const handleSyncAndOpenPresentation = () => {
    if (isClassroomOutOfSync(media, project.interactiveClassroom)) {
      const derived = deriveClassroomDataFromMedia(media);
      const customCards = (project.interactiveClassroom?.flashcards ?? []).filter((c) =>
        c.id.startsWith('fc-custom-')
      );
      onUpdateProject((prev) => ({
        ...prev,
        interactiveClassroom: {
          ...derived,
          flashcards: [...derived.flashcards, ...customCards],
        },
      }));
    }
    onNotify(
      'Presentasi Interaktif disiapkan dari gabungan LK 1 dan Interactive Classroom.',
      'success'
    );
    onOpenPresentation?.();
  };

  const handleAddTemplateBlock = () => {
    const nextBlock = {
      id: `blk-${Date.now()}`,
      section: `Bagian ${media.templateBlocks.length + 1}`,
      heading: 'Judul Aktivitas Baru',
      body: '',
      teacherNote: '',
    };
    updateMedia({ templateBlocks: [...media.templateBlocks, nextBlock] });
  };

  const handleUpdateBlock = (
    id: string,
    field: 'section' | 'heading' | 'body' | 'teacherNote',
    value: string
  ) => {
    updateMedia({
      templateBlocks: media.templateBlocks.map((blk) =>
        blk.id === id ? { ...blk, [field]: value } : blk
      ),
    });
  };

  const handleDeleteBlock = (id: string) => {
    updateMedia({
      templateBlocks: media.templateBlocks.filter((blk) => blk.id !== id),
    });
  };

  const handleAddPeerCriterion = () => {
    if (!newCriterion.trim()) return;
    updateMedia({
      peerReviewChecklist: [
        ...media.peerReviewChecklist,
        {
          id: `pr-${Date.now()}`,
          criterion: newCriterion.trim(),
          checked: false,
          notes: '',
        },
      ],
    });
    setNewCriterion('');
  };

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateExternalUrl(newLinkUrl);
    if (!newLinkLabel.trim() || !check.isValidFormat) {
      onNotify(check.message || 'Isi label dan URL lengkap dengan https://.', 'warning');
      return;
    }
    const nextLink: MediaResourceLink = {
      id: `lnk-${Date.now()}`,
      label: newLinkLabel.trim(),
      url: newLinkUrl.trim(),
      category: newLinkCategory,
      notes: newLinkNotes.trim(),
    };
    updateMedia({ savedLinks: [...media.savedLinks, nextLink] });
    setNewLinkLabel('');
    setNewLinkUrl('');
    setNewLinkNotes('');
    onNotify('Tautan media berhasil disimpan.', 'success');
  };

  const handleExportLk1Text = () => {
    const lines = [
      'LEMBAR KERJA 1 (LK 1) — RANCANGAN MEDIA PEMBELAJARAN',
      'Digital Teacher Studio · Komdigi × INOVASI Kabupaten Lombok Barat',
      '==================================================================',
      `Proyek: ${project.name}`,
      `Guru / Sekolah: ${project.teacherName || '-'} / ${project.schoolName || '-'}`,
      `Judul Media: ${media.title || '-'}`,
      `Jenjang & Kelas: ${media.schoolLevel} Kelas ${media.grade}`,
      `Fokus Penguatan: ${media.focuses.join(', ')}`,
      `Topik Materi: ${media.subjectTopic || '-'}`,
      `Jenis Media: ${media.mediaType}`,
      '',
      `Tujuan Pembelajaran:\n${media.learningObjective || '-'}`,
      '',
      `Kesulitan Belajar Murid:\n${media.studentDifficulties || '-'}`,
      '',
      `Strategi Penggunaan di Kelas:\n${media.classroomStrategy || '-'}`,
      '',
      `Alternatif Pembelajaran Luring:\n${media.offlineAlternative || '-'}`,
      '',
      `Penyesuaian Pembelajaran Inklusif:\n${media.inclusiveAdaptation || '-'}`,
      '',
      `Kaitan PELITA LOBAR:\n${media.pelitaLobarLink || '-'}`,
      '',
      `Kaitan BSAN:\n${media.bsanLink || '-'}`,
      '',
      'RANCANGAN TEMPLATE MEDIA:',
      ...media.templateBlocks.map(
        (b, idx) =>
          `${idx + 1}. [${b.section}] ${b.heading}\n   Isi: ${b.body || '-'}\n   Catatan Guru: ${b.teacherNote || '-'}`
      ),
      '',
      'HASIL CHECKLIST UJI SEJAWAT:',
      ...media.peerReviewChecklist.map(
        (item, idx) =>
          `${idx + 1}. [${item.checked ? 'Sesuai' : 'Belum'}] ${item.criterion} (${item.notes || 'tanpa catatan'})`
      ),
      '',
      'TAUTAN MEDIA TERSIMPAN:',
      ...(media.savedLinks.length > 0
        ? media.savedLinks.map((l) => `- ${l.label} (${l.category}): ${l.url}`)
        : ['- Belum ada tautan tersimpan']),
    ];

    downloadTextFile(
      lines.join('\n'),
      `${sanitizeFilename(media.title || project.name, 'lk1-media')}-lk1.txt`
    );
    onNotify('Hasil praktik LK 1 berhasil diekspor sebagai berkas teks (.txt).', 'success');
  };

  const handleExportLk1Doc = () => {
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const html = `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8" /><title>${esc(media.title || 'LK 1 Media Pembelajaran')}</title></head>
<body style="font-family:Arial,sans-serif;color:#1E293B;max-width:760px;margin:28px auto;line-height:1.6;">
<h1 style="color:#102C58;font-size:22px;margin-bottom:4px;">LK 1 — ${esc(media.title || 'Rancangan Media Pembelajaran')}</h1>
<p style="color:#64748B;font-size:13px;margin-top:0;">${esc(media.schoolLevel)} Kelas ${media.grade} · Fokus: ${esc(media.focuses.join(', '))} · ${esc(media.mediaType)}</p>
<hr style="border:none;border-top:1px solid #cbd5e1;margin:16px 0;" />
<h3>Tujuan Pembelajaran</h3><p>${esc(media.learningObjective || '-')}</p>
<h3>Kesulitan Belajar Murid</h3><p>${esc(media.studentDifficulties || '-')}</p>
<h3>Strategi Penggunaan di Kelas</h3><p>${esc(media.classroomStrategy || '-')}</p>
<h3>Alternatif Pembelajaran Luring</h3><p>${esc(media.offlineAlternative || '-')}</p>
<h3>Penyesuaian Pembelajaran Inklusif</h3><p>${esc(media.inclusiveAdaptation || '-')}</p>
<h3>Kaitan PELITA LOBAR & BSAN</h3>
<p><strong>PELITA LOBAR:</strong> ${esc(media.pelitaLobarLink || '-')}</p>
<p><strong>BSAN:</strong> ${esc(media.bsanLink || '-')}</p>
<h3>Struktur Media (${esc(media.templateName)})</h3>
${media.templateBlocks
  .map(
    (b) =>
      `<div style="border:1px solid #cbd5e1;padding:12px;margin-bottom:10px;"><strong>${esc(b.section)} — ${esc(b.heading)}</strong><p>${esc(b.body || '-')}</p><p style="color:#475569;font-size:12px;">Catatan Guru: ${esc(b.teacherNote || '-')}</p></div>`
  )
  .join('')}
</body></html>`;

    downloadTextFile(
      html,
      `${sanitizeFilename(media.title || project.name, 'lk1-media')}-lk1.doc`,
      'application/msword;charset=utf-8'
    );
    onNotify('Dokumen LK 1 (.doc) berhasil diekspor dan siap dibuka di Word/Google Docs.', 'success');
  };

  const scanText = [
    media.title,
    media.learningObjective,
    media.studentDifficulties,
    media.aiPastedResult,
    ...media.templateBlocks.map((b) => `${b.heading} ${b.body}`),
  ].join('\n');

  const peerDone = media.peerReviewChecklist.filter((i) => i.checked).length;
  const hasAnyAiFieldsFilled = Boolean(
    media.classroomStrategy.trim() ||
      media.offlineAlternative.trim() ||
      media.inclusiveAdaptation.trim() ||
      media.pelitaLobarLink.trim() ||
      media.bsanLink.trim()
  );

  return (
    <div className="space-y-6">
      {/* Header & Sub-navigation */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#2563EB]">Modul 01 · Lembar Kerja 1 (LK 1)</p>
          <h1 className="mt-1 text-2xl font-bold text-[#102C58]">Learning Media Studio</h1>
          <p className="mt-1 text-sm text-slate-600">
            Rancang LK 1 dengan pengisian otomatis AI yang dapat disesuaikan, lalu buat prompt R-T-C-F untuk menghasilkan Mini App di Gemini Canvas atau ChatGPT.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportLk1Text}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Ekspor TXT
          </button>
          <button
            type="button"
            onClick={handleExportLk1Doc}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#102C58] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C2245] whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Ekspor Dokumen LK 1
          </button>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Bagian Learning Media Studio"
        className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
      >
        {[
          { id: 'lk1', label: '1. Formulir LK 1' },
          { id: 'ai', label: '2. Prompt Mini App (Gemini Canvas / ChatGPT)' },
          { id: 'template', label: '3. Editor Template Media' },
          { id: 'review', label: `4. Uji Sejawat (${peerDone}/${media.peerReviewChecklist.length}) & Tautan` },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`min-h-10 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-white text-[#102C58] shadow-sm'
                  : 'text-slate-600 hover:text-[#102C58]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: LK 1 Form */}
      {activeTab === 'lk1' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6">
          {/* Bagian A: Core Context Filled by Teacher */}
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#102C58]">
                Bagian A — Identitas Media & Kebutuhan Belajar Murid
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Isi informasi dasar kelas berikut. Setelah Judul/Topik dan Tujuan Pembelajaran terisi, 5 kolom pedagogi di Bagian B dapat terisi otomatis dengan bantuan AI.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label htmlFor="lk1-title" className="block text-xs font-semibold text-slate-700">
                  Judul Media Pembelajaran
                </label>
                <input
                  id="lk1-title"
                  type="text"
                  value={media.title}
                  onChange={(e) => updateMedia({ title: e.target.value })}
                  placeholder="Contoh: Simulasi Pecahan Kue Tradisional Lombok"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              {/* Jenjang SD/MI & Kelas 1-6 */}
              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Jenjang Satuan Pendidikan
                </span>
                <div className="mt-1.5 flex gap-2">
                  {(['SD', 'MI'] as SchoolLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updateMedia({ schoolLevel: lvl })}
                      className={`min-h-10 flex-1 rounded-lg border px-4 py-2 text-sm font-semibold ${
                        media.schoolLevel === lvl
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700">Kelas (1–6)</span>
                <div className="mt-1.5 grid grid-cols-6 gap-1.5">
                  {GRADES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => updateMedia({ grade: g })}
                      className={`min-h-10 rounded-lg border text-sm font-semibold tabular-nums ${
                        media.grade === g
                          ? 'border-[#102C58] bg-[#102C58] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fokus Literasi, Numerasi, Karakter */}
              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Fokus Penguatan (boleh pilih lebih dari satu)
                </span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {FOCUSES.map((focus) => {
                    const selected = media.focuses.includes(focus);
                    return (
                      <button
                        key={focus}
                        type="button"
                        onClick={() => toggleFocus(focus)}
                        className={`min-h-10 rounded-lg border px-4 py-2 text-xs font-semibold ${
                          selected
                            ? 'border-[#2563EB] bg-blue-50 text-[#102C58]'
                            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {selected ? `✓ ${focus}` : focus}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Jenis Media */}
              <div>
                <label htmlFor="lk1-mediatype" className="block text-xs font-semibold text-slate-700">
                  Jenis Media Pembelajaran
                </label>
                <select
                  id="lk1-mediatype"
                  value={media.mediaType}
                  onChange={(e) => updateMedia({ mediaType: e.target.value as MediaType })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                >
                  {MEDIA_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="lk1-topic" className="block text-xs font-semibold text-slate-700">
                  Topik / Materi Pembelajaran
                </label>
                <input
                  id="lk1-topic"
                  type="text"
                  value={media.subjectTopic}
                  onChange={(e) => updateMedia({ subjectTopic: e.target.value })}
                  placeholder="Contoh: Membandingkan Pecahan Sederhana / Membaca Pemahaman Teks Pendek"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="lk1-objective" className="block text-xs font-semibold text-slate-700">
                  Tujuan Pembelajaran
                </label>
                <textarea
                  id="lk1-objective"
                  rows={3}
                  value={media.learningObjective}
                  onChange={(e) => updateMedia({ learningObjective: e.target.value })}
                  placeholder="Rumuskan kemampuan konkret yang diharapkan dikuasai murid setelah belajar..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="lk1-difficulties" className="block text-xs font-semibold text-slate-700">
                  Kesulitan Belajar Murid
                </label>
                <textarea
                  id="lk1-difficulties"
                  rows={3}
                  value={media.studentDifficulties}
                  onChange={(e) => updateMedia({ studentDifficulties: e.target.value })}
                  placeholder="Uraikan miskonsepsi atau hambatan yang sering ditemui murid di kelas..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Bagian B: 5 AI-Assisted Pedagogical Fields (Fully Editable) */}
          <div className="border-t border-slate-200 pt-6 space-y-5">
            <div className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#102C58]">
                  Bagian B — Strategi Kelas, Luring, Inklusif, PELITA LOBAR & BSAN
                </h2>
                <p className="text-xs leading-relaxed text-slate-600">
                  Kelima kolom di bawah ini terisi otomatis dengan bantuan AI berdasarkan Bagian A, dan tetap bebas Bapak/Ibu sesuaikan langsung.
                </p>
                <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={autoFillEnabled}
                    onChange={(e) => setAutoFillEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                  />
                  <span>Isi otomatis dengan AI saat Bagian A selesai diisi (jika 5 kolom masih kosong)</span>
                </label>
              </div>

              <button
                type="button"
                disabled={isAutoFilling}
                onClick={() => void runLk1AiAutofill({ overwriteExisting: true, silent: false })}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {isAutoFilling ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyusun dengan AI…
                  </>
                ) : hasAnyAiFieldsFilled ? (
                  <>
                    <RefreshCw className="h-4 w-4" />
                    Perbarui 5 Kolom dengan AI
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" />
                    Isi Otomatis 5 Kolom (AI)
                  </>
                )}
              </button>
            </div>

            {autoFillError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{autoFillError}</span>
              </div>
            )}

            {autoFillInfo && !autoFillError && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-green-200 bg-green-50/70 p-3.5 text-xs text-slate-800"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                <span>{autoFillInfo}</span>
              </div>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label htmlFor="lk1-strategy" className="block text-xs font-semibold text-slate-700">
                  Strategi Penggunaan Media di Kelas (termasuk pemanfaatan PID) · Dibantu AI, dapat disesuaikan
                </label>
                <textarea
                  id="lk1-strategy"
                  rows={3}
                  value={media.classroomStrategy}
                  onChange={(e) => updateMedia({ classroomStrategy: e.target.value })}
                  placeholder="Terisi otomatis AI atau tulis langkah apersepsi, eksplorasi murid di PID/kelompok, hingga refleksi..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="lk1-offline" className="block text-xs font-semibold text-slate-700">
                  Alternatif Pembelajaran Luring · Dibantu AI, dapat disesuaikan
                </label>
                <textarea
                  id="lk1-offline"
                  rows={3}
                  value={media.offlineAlternative}
                  onChange={(e) => updateMedia({ offlineAlternative: e.target.value })}
                  placeholder="Terisi otomatis AI atau tulis alternatif kartu cetak kertas, benda konkret sekitar kelas, papan tulis manual..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="lk1-inclusive" className="block text-xs font-semibold text-slate-700">
                  Penyesuaian Pembelajaran Inklusif · Dibantu AI, dapat disesuaikan
                </label>
                <textarea
                  id="lk1-inclusive"
                  rows={3}
                  value={media.inclusiveAdaptation}
                  onChange={(e) => updateMedia({ inclusiveAdaptation: e.target.value })}
                  placeholder="Terisi otomatis AI atau tulis huruf besar kontras tinggi, instruksi bertahap, pendampingan teman sebaya..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="lk1-pelita" className="block text-xs font-semibold text-slate-700">
                  Kaitan PELITA LOBAR · Dibantu AI, dapat disesuaikan
                </label>
                <textarea
                  id="lk1-pelita"
                  rows={3}
                  value={media.pelitaLobarLink}
                  onChange={(e) => updateMedia({ pelitaLobarLink: e.target.value })}
                  placeholder="Terisi otomatis AI atau jelaskan keterkaitan media dengan penguatan literasi/numerasi PELITA LOBAR..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="lk1-bsan" className="block text-xs font-semibold text-slate-700">
                  Kaitan BSAN (Belajar Aman dan Nyaman) · Dibantu AI, dapat disesuaikan
                </label>
                <textarea
                  id="lk1-bsan"
                  rows={3}
                  value={media.bsanLink}
                  onChange={(e) => updateMedia({ bsanLink: e.target.value })}
                  placeholder="Terisi otomatis AI atau jelaskan prinsip aman, ramah anak, anti-perundungan, dan umpan balik positif..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-500">
              Seluruh isian LK 1 di atas otomatis menyinkronkan <strong>Interactive Classroom (PID)</strong> dan Prompt R-T-C-F Mini App.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenClassroom && (
                <button
                  type="button"
                  onClick={handleSyncAndOpenClassroom}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#102C58] hover:bg-slate-50"
                >
                  <Presentation className="h-4 w-4 text-[#2563EB]" />
                  Buka Interactive Classroom (PID)
                </button>
              )}
              {onOpenPresentation && (
                <button
                  type="button"
                  onClick={handleSyncAndOpenPresentation}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#102C58] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0C2245]"
                >
                  <MonitorPlay className="h-4 w-4 text-[#F5B82E]" />
                  Buat Presentasi Interaktif
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  handleGeneratePrompt('mini-app-canvas');
                  setActiveTab('ai');
                }}
                className="min-h-10 rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Lanjut ke Prompt Mini App
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Tab 2: R-T-C-F Mini App Prompt & Manual AI Workflow */}
      {activeTab === 'ai' && (
        <div className="space-y-5">
          {/* Prompt Mode Selector + Canvas Instructions */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-[#102C58]">
                  Pilih Jenis Keluaran Prompt R-T-C-F
                </h2>
                <p className="text-xs text-slate-600">
                  Mode Mini App menghasilkan prompt siap tempel ke <strong>Gemini Canvas</strong> atau <strong>ChatGPT Canvas</strong> agar langsung menjadi aplikasi pembelajaran interaktif (HTML mandiri) yang bisa dijalankan di PID maupun luring.
                </p>
              </div>
              <div className="flex gap-1.5 rounded-lg border border-slate-200 bg-slate-100 p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setPromptMode('mini-app-canvas');
                    handleGeneratePrompt('mini-app-canvas');
                  }}
                  className={`min-h-9 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    promptMode === 'mini-app-canvas'
                      ? 'bg-white text-[#102C58] shadow-sm'
                      : 'text-slate-600 hover:text-[#102C58]'
                  }`}
                >
                  Mini App (Gemini Canvas / ChatGPT)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPromptMode('lesson-draft');
                    handleGeneratePrompt('lesson-draft');
                  }}
                  className={`min-h-9 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    promptMode === 'lesson-draft'
                      ? 'bg-white text-[#102C58] shadow-sm'
                      : 'text-slate-600 hover:text-[#102C58]'
                  }`}
                >
                  Draf Materi Teks
                </button>
              </div>
            </div>

            {promptMode === 'mini-app-canvas' && (
              <ol className="grid gap-2.5 border-t border-slate-100 pt-3.5 text-xs text-slate-700 sm:grid-cols-3">
                <li className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <strong className="text-[#102C58]">1. Salin Prompt Mini App</strong>
                  <p className="mt-1 text-slate-600">
                    Klik <em>Buat Prompt</em> lalu <em>Salin Prompt</em>. Seluruh isian LK 1 Anda sudah tertanam di dalamnya.
                  </p>
                </li>
                <li className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <strong className="text-[#102C58]">2. Jalankan di Gemini Canvas / ChatGPT</strong>
                  <p className="mt-1 text-slate-600">
                    Aktifkan fitur <strong>Canvas</strong> di Gemini atau ChatGPT, tempel prompt, lalu uji pratinjau Mini App-nya.
                  </p>
                </li>
                <li className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <strong className="text-[#102C58]">3. Simpan & Uji Luring di Sini</strong>
                  <p className="mt-1 text-slate-600">
                    Tempel kode HTML hasil Canvas pada kolom bawah untuk langsung mempratinjau dan mengunduh file <code>.html</code> luring.
                  </p>
                </li>
              </ol>
            )}
          </section>

          <AIWorkflowPanel
            title={
              promptMode === 'mini-app-canvas'
                ? 'Prompt Generator Mini App R-T-C-F (Gemini Canvas / ChatGPT)'
                : 'Prompt Generator Draf Media R-T-C-F (Role · Task · Context · Format)'
            }
            subtitle={
              promptMode === 'mini-app-canvas'
                ? 'Susun prompt siap pakai untuk membuat Mini App pembelajaran interaktif di Gemini Canvas atau ChatGPT Canvas.'
                : 'Susun prompt draf teks dari isian LK 1, salin ke ChatGPT atau Gemini, lalu tempel dan tinjau hasilnya.'
            }
            promptValue={media.rtcfPrompt}
            pastedResult={media.aiPastedResult}
            reviewNotes={media.aiReviewedNotes}
            savedAt={media.aiResultSavedAt}
            geminiLabel="Buka Gemini Canvas"
            chatGptLabel="Buka ChatGPT"
            pastedPlaceholder={
              promptMode === 'mini-app-canvas'
                ? 'Tempel kode HTML Mini App (<!DOCTYPE html>...) atau tautan/hasil keluaran dari Gemini Canvas / ChatGPT di sini...'
                : 'Tempel hasil keluaran dari ChatGPT atau Gemini di sini, lalu periksa kembali kebenaran fakta...'
            }
            onGeneratePrompt={() => handleGeneratePrompt()}
            onPromptChange={(next) => updateMedia({ rtcfPrompt: next })}
            onPastedResultChange={(next) => updateMedia({ aiPastedResult: next })}
            onReviewNotesChange={(next) => updateMedia({ aiReviewedNotes: next })}
            onSaveResult={() => {
              updateMedia({ aiResultSavedAt: new Date().toISOString() });
              onNotify('Hasil AI yang telah ditinjau guru berhasil disimpan.', 'success');
            }}
            onApplyToEditor={() => {
              if (detectedMiniAppHtml) {
                setShowMiniAppPreview(true);
                onNotify('Kode HTML Mini App terdeteksi dan ditampilkan pada pratinjau langsung.', 'success');
                return;
              }
              const parts = media.aiPastedResult
                .split(/\n{2,}/)
                .map((p) => p.trim())
                .filter(Boolean)
                .slice(0, 6);
              if (parts.length > 0) {
                updateMedia({
                  templateBlocks: parts.map((body, idx) => ({
                    id: `blk-ai-${Date.now()}-${idx}`,
                    section: `Bagian ${idx + 1}`,
                    heading: body.split('\n')[0].slice(0, 80),
                    body,
                    teacherNote: 'Hasil tinjauan guru dari draf AI.',
                  })),
                });
                setActiveTab('template');
                onNotify('Hasil AI telah dimuat ke Editor Template Media untuk disunting.', 'success');
              }
            }}
            applyLabel={detectedMiniAppHtml ? 'Pratinjau Mini App' : 'Muat ke Template Media'}
            onNotify={onNotify}
          />

          {/* Live Sandboxed Mini App Preview & Offline HTML Download */}
          {detectedMiniAppHtml && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Code2 className="h-5 w-5 text-[#2563EB]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#102C58]">
                      Kode HTML Mini App Terdeteksi
                    </h3>
                    <p className="text-xs text-slate-600">
                      Uji langsung di kotak pratinjau terisolasi atau unduh sebagai berkas <code>.html</code> agar bisa dijalankan luring di PID kelas.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setShowMiniAppPreview((v) => !v)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-4 w-4" />
                    {showMiniAppPreview ? 'Sembunyikan Pratinjau' : 'Jalankan Pratinjau Mini App'}
                  </button>
                  {onOpenClassroom && (
                    <button
                      type="button"
                      onClick={handleSyncAndOpenClassroom}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                    >
                      <Presentation className="h-4 w-4" />
                      Jalankan di Interactive Classroom
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadMiniAppHtml}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-green-700"
                  >
                    <Download className="h-4 w-4" />
                    Unduh Mini App (.html Luring)
                  </button>
                </div>
              </div>

              {showMiniAppPreview && (
                <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
                  <iframe
                    title="Pratinjau Mini App Pembelajaran"
                    sandbox="allow-scripts"
                    srcDoc={detectedMiniAppHtml}
                    className="h-[520px] w-full border-0"
                  />
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Tab 3: Template-based Media Editor */}
      {activeTab === 'template' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#102C58]">Editor Media Berbasis Template</h2>
              <p className="text-sm text-slate-600">
                Terisi otomatis dari Formulir LK 1 dan bebas disunting. Perubahan di sini langsung memperbarui <strong>Presentasi Interaktif</strong>, <strong>Game Edukatif</strong>, dan <strong>LKPD Luring</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Pilih jenis template media"
                value={media.templateName}
                onChange={(e) => {
                  const nextTemplate = e.target.value as LearningMediaData['templateName'];
                  updateMedia({ templateName: nextTemplate });
                }}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="Aktivitas Terbimbing">Template: Aktivitas Terbimbing</option>
                <option value="Eksplorasi PID">Template: Eksplorasi PID</option>
                <option value="Kartu Belajar">Template: Kartu Belajar</option>
              </select>
              <button
                type="button"
                disabled={isTemplateFilling}
                onClick={() => void runTemplateAutofill({ overwriteExisting: true, silent: false })}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#102C58] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0C2245] disabled:opacity-60"
              >
                {isTemplateFilling ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#F5B82E]" />
                ) : (
                  <Wand2 className="h-4 w-4 text-[#F5B82E]" />
                )}
                {isTemplateFilling ? 'Menyusun Template…' : 'Isi Otomatis Template dari LK 1'}
              </button>
              <button
                type="button"
                onClick={() => setPreviewTemplate((v) => !v)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Eye className="h-4 w-4" />
                {previewTemplate ? 'Kembali ke Editor' : 'Pratinjau Layar'}
              </button>
              <button
                type="button"
                onClick={handleAddTemplateBlock}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                <Plus className="h-4 w-4" />
                Tambah Bagian
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#102C58]">
              <input
                type="checkbox"
                checked={templateAutoFillEnabled}
                onChange={(e) => setTemplateAutoFillEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
              />
              <span>
                Isi otomatis blok template dari isian LK 1 saat masih kosong (dapat diubah kapan saja)
              </span>
            </label>
            <button
              type="button"
              disabled={isTemplateFilling}
              onClick={() =>
                void runTemplateAutofill({
                  overwriteExisting: true,
                  silent: false,
                  templateNameOverride: media.templateName,
                })
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sesuaikan Ulang ke Format &ldquo;{media.templateName}&rdquo;
            </button>
          </div>

          {templateFillInfo && (
            <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50/70 px-3.5 py-2.5 text-xs text-green-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
              <p>{templateFillInfo}</p>
            </div>
          )}

          {previewTemplate ? (
            <div className="space-y-4">
              {media.templateBlocks.map((blk, i) => (
                <div
                  key={blk.id}
                  className="rounded-xl border border-slate-200 bg-[#102C58] p-6 text-white"
                >
                  <p className="text-xs font-semibold text-[#F5B82E]">
                    0{i + 1} · {blk.section} · {media.templateName}
                  </p>
                  <h3 className="mt-2 text-xl font-bold">{blk.heading || 'Tanpa Judul'}</h3>
                  <p className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-slate-100">
                    {blk.body || '(Isi materi belum ditulis)'}
                  </p>
                  {blk.teacherNote && (
                    <p className="mt-4 border-t border-white/15 pt-3 text-xs text-slate-300">
                      Catatan Guru: {blk.teacherNote}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {media.templateBlocks.map((blk, idx) => (
                <div
                  key={blk.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#102C58] tabular-nums">
                        Bagian {idx + 1}
                      </span>
                      <input
                        type="text"
                        aria-label={`Label bagian ${idx + 1}`}
                        value={blk.section}
                        onChange={(e) => handleUpdateBlock(blk.id, 'section', e.target.value)}
                        className="w-40 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                      />
                    </div>
                    {media.templateBlocks.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBlock(blk.id)}
                        aria-label={`Hapus bagian ${idx + 1}`}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    value={blk.heading}
                    onChange={(e) => handleUpdateBlock(blk.id, 'heading', e.target.value)}
                    placeholder="Judul layar/bagian media..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 focus:border-[#2563EB] focus:outline-none"
                  />

                  <textarea
                    rows={3}
                    value={blk.body}
                    onChange={(e) => handleUpdateBlock(blk.id, 'body', e.target.value)}
                    placeholder="Isi penjelasan, instruksi aktivitas murid, atau pertanyaan pemantik..."
                    className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-800 focus:border-[#2563EB] focus:outline-none"
                  />

                  <input
                    type="text"
                    value={blk.teacherNote}
                    onChange={(e) => handleUpdateBlock(blk.id, 'teacherNote', e.target.value)}
                    placeholder="Catatan panduan guru / tips inklusif / versi luring..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-600 focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 4: Peer Review Checklist & Saved Media Links */}
      {activeTab === 'review' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Peer Review Checklist */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CheckSquare className="h-5 w-5 text-[#2563EB]" />
              <h2 className="text-base font-bold text-[#102C58]">Checklist Uji Sejawat</h2>
            </div>
            <p className="text-sm text-slate-600">
              Gunakan daftar ini saat sesi umpan balik antarguru untuk memastikan media siap dipakai di kelas.
            </p>

            <div className="space-y-3">
              {media.peerReviewChecklist.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-3 space-y-2">
                  <label className="flex cursor-pointer items-start gap-2.5 text-sm font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={() =>
                        updateMedia({
                          peerReviewChecklist: media.peerReviewChecklist.map((p) =>
                            p.id === item.id ? { ...p, checked: !p.checked } : p
                          ),
                        })
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#16A34A]"
                    />
                    <span>{item.criterion}</span>
                  </label>
                  <input
                    type="text"
                    value={item.notes}
                    onChange={(e) =>
                      updateMedia({
                        peerReviewChecklist: media.peerReviewChecklist.map((p) =>
                          p.id === item.id ? { ...p, notes: e.target.value } : p
                        ),
                      })
                    }
                    placeholder="Catatan masukan dari rekan sejawat..."
                    className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-2">
              <input
                type="text"
                value={newCriterion}
                onChange={(e) => setNewCriterion(e.target.value)}
                placeholder="Tambah kriteria uji sejawat baru..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={handleAddPeerCriterion}
                className="min-h-9 rounded-lg bg-[#102C58] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0C2245]"
              >
                Tambah
              </button>
            </div>
          </section>

          {/* Saved Media Links */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-[#2563EB]" />
              <h2 className="text-base font-bold text-[#102C58]">Penyimpanan Tautan Media</h2>
            </div>
            <p className="text-sm text-slate-600">
              Simpan tautan Mini App Gemini Canvas, ChatGPT, Canva, Google Slides, Wordwall, atau Quizizz milik Bapak/Ibu.
            </p>

            <form onSubmit={handleAddLink} className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  value={newLinkLabel}
                  onChange={(e) => setNewLinkLabel(e.target.value)}
                  placeholder="Nama tautan (mis. Mini App Pecahan)"
                  className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                />
                <select
                  aria-label="Kategori tautan"
                  value={newLinkCategory}
                  onChange={(e) =>
                    setNewLinkCategory(e.target.value as MediaResourceLink['category'])
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
                >
                  <option value="Media">Media</option>
                  <option value="Kuis">Kuis</option>
                  <option value="Referensi">Referensi</option>
                </select>
              </div>
              <input
                type="url"
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newLinkNotes}
                  onChange={(e) => setNewLinkNotes(e.target.value)}
                  placeholder="Catatan singkat (opsional)"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
                />
                <button
                  type="submit"
                  className="min-h-9 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
                >
                  Simpan Tautan
                </button>
              </div>
            </form>

            {media.savedLinks.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada tautan media tersimpan.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {media.savedLinks.map((lnk) => (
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
                        updateMedia({
                          savedLinks: media.savedLinks.filter((item) => item.id !== lnk.id),
                        })
                      }
                      aria-label={`Hapus tautan ${lnk.label}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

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
