import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  Code2,
  Dices,
  Download,
  Eraser,
  FlipHorizontal2,
  HelpCircle,
  Loader2,
  Maximize2,
  Minimize2,
  MonitorPlay,
  PenTool,
  PieChart,
  Play,
  Pause,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Shapes,
  Shuffle,
  Sparkles,
  SpellCheck,
  Trash2,
  Undo2,
} from 'lucide-react';
import { GEOMETRY_SHAPES } from '../../data/sampleData';
import type {
  ClassroomToolId,
  FlashcardItem,
  MatchingPairItem,
  StudioProject,
} from '../../types/studio';
import {
  computeLearningMediaSignature,
  deriveClassroomDataFromMedia,
  hasSubstantiveLk1Content,
  isClassroomOutOfSync,
  mergeAiClassroomPayload,
  type AiClassroomSyncPayload,
} from '../../utils/classroomSync';
import { downloadBlob } from '../../utils/download';
import { safeParseJsonResponse } from '../../utils/lk1AutofillFallback';
import { generateWordScrambleLetters } from '../../utils/projectUtils';
import { extractHtmlMiniAppCode } from '../../utils/prompts';

interface Stroke {
  tool: 'pen' | 'eraser';
  color: string;
  size: number;
  points: Array<{ x: number; y: number }>;
}

interface InteractiveClassroomProps {
  project?: StudioProject | null;
  onUpdateProject?: (updater: (prev: StudioProject) => StudioProject) => void;
  onOpenMediaStudio?: () => void;
  onOpenPresentation?: () => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

const PEN_COLORS = [
  { label: 'Navy', value: '#102C58' },
  { label: 'Biru', value: '#2563EB' },
  { label: 'Merah', value: '#DC2626' },
  { label: 'Hijau', value: '#16A34A' },
  { label: 'Kuning Tua', value: '#D97706' },
  { label: 'Hitam', value: '#0F172A' },
];

const TOOL_TABS: Array<{
  id: ClassroomToolId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'whiteboard', label: 'Papan Tulis', icon: PenTool },
  { id: 'fractions', label: 'Pecahan', icon: PieChart },
  { id: 'counting', label: 'Berhitung', icon: Calculator },
  { id: 'shapes', label: 'Bangun Datar', icon: Shapes },
  { id: 'flashcards', label: 'Flashcard', icon: FlipHorizontal2 },
  { id: 'matching', label: 'Mencocokkan', icon: CheckCircle2 },
  { id: 'wordbuilder', label: 'Susun Kata', icon: SpellCheck },
  { id: 'quiz', label: 'Kuis', icon: HelpCircle },
  { id: 'randomizer', label: 'Pengacak Angka', icon: Dices },
  { id: 'timer', label: 'Timer Kelas', icon: Clock },
];

function playSoftBell() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.92);
  } catch {
    // Audio playback optional
  }
}

function shuffleMatchingColumn(items: MatchingPairItem[]): MatchingPairItem[] {
  if (items.length <= 1) return [...items];
  const rotated = [...items.slice(2), ...items.slice(0, 2)];
  return rotated.reverse();
}

export const InteractiveClassroom: React.FC<InteractiveClassroomProps> = ({
  project = null,
  onUpdateProject,
  onOpenMediaStudio,
  onOpenPresentation,
  onNotify,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const media = project?.learningMedia ?? null;

  const mediaSignature = useMemo(
    () => (media ? computeLearningMediaSignature(media) : ''),
    [media]
  );

  const localDerivedData = useMemo(
    () =>
      media
        ? deriveClassroomDataFromMedia(media)
        : deriveClassroomDataFromMedia({
            title: '',
            schoolLevel: 'SD',
            grade: 4,
            focuses: ['Numerasi'],
            subjectTopic: '',
            learningObjective: '',
            studentDifficulties: '',
            mediaType: 'Slide Interaktif PID',
            classroomStrategy: '',
            offlineAlternative: '',
            inclusiveAdaptation: '',
            pelitaLobarLink: '',
            bsanLink: '',
            rtcfPrompt: '',
            aiPastedResult: '',
            aiReviewedNotes: '',
            aiResultSavedAt: null,
            templateName: 'Aktivitas Terbimbing',
            templateBlocks: [],
            peerReviewChecklist: [],
            savedLinks: [],
          }),
    [media]
  );

  const classroomData = useMemo(() => {
    if (
      project?.interactiveClassroom &&
      project.interactiveClassroom.syncedFromSignature === mediaSignature
    ) {
      return project.interactiveClassroom;
    }
    return localDerivedData;
  }, [project?.interactiveClassroom, mediaSignature, localDerivedData]);

  const detectedMiniAppHtml = useMemo(
    () => (media ? extractHtmlMiniAppCode(media.aiPastedResult) : null),
    [media]
  );

  const [activeTool, setActiveTool] = useState<ClassroomToolId>(classroomData.recommendedTool);
  const [showMiniAppStage, setShowMiniAppStage] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSyncingAi, setIsSyncingAi] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const autoSyncedKeysRef = useRef<Set<string>>(new Set());
  const lastToolProjectKeyRef = useRef<string>('');

  // 1. Digital Whiteboard state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawTool, setDrawTool] = useState<'pen' | 'eraser'>('pen');
  const [penColor, setPenColor] = useState('#102C58');
  const [penSize, setPenSize] = useState(5);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [redoStack, setRedoStack] = useState<Stroke[]>([]);
  const [boardStampedHeader, setBoardStampedHeader] = useState<string | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const isDrawingRef = useRef(false);

  // 2. Fraction Simulation state (initialized from LK 1 preset)
  const [numA, setNumA] = useState(classroomData.fractionPreset.numA);
  const [denA, setDenA] = useState(classroomData.fractionPreset.denA);
  const [numB, setNumB] = useState(classroomData.fractionPreset.numB);
  const [denB, setDenB] = useState(classroomData.fractionPreset.denB);

  // 3. Counting Activity state (initialized from LK 1 preset)
  const [countOp, setCountOp] = useState<'+' | '-' | '×'>(classroomData.countingPreset.op);
  const [countA, setCountA] = useState(classroomData.countingPreset.a);
  const [countB, setCountB] = useState(classroomData.countingPreset.b);
  const [countInput, setCountInput] = useState('');
  const [countFeedback, setCountFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [countScore, setCountScore] = useState(0);

  // 4. Geometry 2D Shapes state
  const [selectedShapeId, setSelectedShapeId] = useState(
    classroomData.highlightedShapeId ?? GEOMETRY_SHAPES[0].id
  );
  const [shapeScale, setShapeScale] = useState(100);

  // 5. Flashcards state
  const cards = classroomData.flashcards;
  const [localExtraCards, setLocalExtraCards] = useState<FlashcardItem[]>([]);
  const displayedCards = project ? cards : [...cards, ...localExtraCards];
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');

  // 6. Matching Game state
  const matchingPairs = classroomData.matchingPairs;
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matchAttempts, setMatchAttempts] = useState(0);
  const [rightOrder, setRightOrder] = useState<MatchingPairItem[]>(() =>
    shuffleMatchingColumn(matchingPairs)
  );

  // 7. Word Builder state
  const wordBuilderItems = classroomData.wordBuilderItems;
  const [wordIndex, setWordIndex] = useState(0);
  const [pickedTileIndexes, setPickedTileIndexes] = useState<number[]>([]);
  const safeWordIndex = wordBuilderItems.length > 0 ? wordIndex % wordBuilderItems.length : 0;
  const currentWordItem = wordBuilderItems[safeWordIndex] ?? {
    word: 'LITERASI',
    hint: 'Kemampuan memahami dan mengolah informasi bacaan.',
  };
  const scrambledLetters = generateWordScrambleLetters(currentWordItem.word, safeWordIndex);
  const builtWord = pickedTileIndexes.map((idx) => scrambledLetters[idx]).join('');

  // 8. Quiz state
  const quizQuestions = classroomData.quizQuestions;
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  // 9. Random Number Picker state
  const [randMin, setRandMin] = useState(1);
  const [randMax, setRandMax] = useState(28);
  const [noRepeat, setNoRepeat] = useState(true);
  const [pickedNumber, setPickedNumber] = useState<number | null>(null);
  const [pickedHistory, setPickedHistory] = useState<number[]>([]);

  // 10. Classroom Timer state
  const [timerSeconds, setTimerSeconds] = useState(classroomData.timerDefaultMinutes * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [customMinutes, setCustomMinutes] = useState(classroomData.timerDefaultMinutes);

  // Persist instant local sync whenever LK 1 signature changes
  useEffect(() => {
    if (!project || !media || !onUpdateProject) return;
    if (isClassroomOutOfSync(media, project.interactiveClassroom)) {
      onUpdateProject((prev) => ({
        ...prev,
        interactiveClassroom: deriveClassroomDataFromMedia(prev.learningMedia),
      }));
    }
  }, [project, media, mediaSignature, onUpdateProject]);

  // Reset interactive sub-states cleanly when classroomData updates from LK 1
  const classroomContentKey = `${project?.id ?? 'none'}|${classroomData.syncedFromSignature}|${classroomData.syncSource}|${classroomData.syncedAt ?? ''}`;
  useEffect(() => {
    setCardIndex(0);
    setCardFlipped(false);
    setSelectedLeft(null);
    setMatchedIds([]);
    setMatchError(null);
    setMatchAttempts(0);
    setRightOrder(shuffleMatchingColumn(classroomData.matchingPairs));
    setWordIndex(0);
    setPickedTileIndexes([]);
    setQuizIndex(0);
    setSelectedOption(null);
    setQuizScore(0);
    setQuizFinished(false);
    setNumA(classroomData.fractionPreset.numA);
    setDenA(classroomData.fractionPreset.denA);
    setNumB(classroomData.fractionPreset.numB);
    setDenB(classroomData.fractionPreset.denB);
    setCountOp(classroomData.countingPreset.op);
    setCountA(classroomData.countingPreset.a);
    setCountB(classroomData.countingPreset.b);
    setCountInput('');
    setCountFeedback('idle');
    if (classroomData.highlightedShapeId) {
      setSelectedShapeId(classroomData.highlightedShapeId);
    }
    if (!timerRunning) {
      setCustomMinutes(classroomData.timerDefaultMinutes);
      setTimerSeconds(classroomData.timerDefaultMinutes * 60);
    }
    const projectSigKey = `${project?.id ?? 'none'}|${classroomData.syncedFromSignature}`;
    if (lastToolProjectKeyRef.current !== projectSigKey) {
      lastToolProjectKeyRef.current = projectSigKey;
      setActiveTool(classroomData.recommendedTool);
    }
  }, [classroomContentKey]);

  // Server-side AI Classroom Sync from LK 1
  const runAiClassroomSync = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!project || !media || !onUpdateProject) return;
      if (!hasSubstantiveLk1Content(media)) {
        if (!options?.silent) {
          onNotify(
            'Isi Judul Media, Topik, atau Tujuan Pembelajaran di Learning Media Studio terlebih dahulu.',
            'warning'
          );
        }
        return;
      }

      setIsSyncingAi(true);
      setSyncError(null);

      try {
        const response = await fetch('/api/classroom-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: media.title,
            schoolLevel: media.schoolLevel,
            grade: media.grade,
            focuses: media.focuses,
            subjectTopic: media.subjectTopic,
            learningObjective: media.learningObjective,
            studentDifficulties: media.studentDifficulties,
            mediaType: media.mediaType,
            classroomStrategy: media.classroomStrategy,
            offlineAlternative: media.offlineAlternative,
            inclusiveAdaptation: media.inclusiveAdaptation,
            pelitaLobarLink: media.pelitaLobarLink,
            bsanLink: media.bsanLink,
            templateBlocks: media.templateBlocks,
          }),
        });

        const parsed = await safeParseJsonResponse<AiClassroomSyncPayload & { error?: string }>(
          response
        );
        const data = parsed.data;
        if (!parsed.ok || !parsed.isJson || !data) {
          const localFallback = deriveClassroomDataFromMedia(media);
          onUpdateProject((prev) => {
            const customCards = (prev.interactiveClassroom?.flashcards ?? []).filter(
              (c) => c.category === 'Buatan Guru'
            );
            return {
              ...prev,
              interactiveClassroom: {
                ...localFallback,
                flashcards: [...localFallback.flashcards, ...customCards],
              },
            };
          });

          const friendlyMsg =
            parsed.status === 429
              ? 'Kuota server AI sedang penuh sementara. Seluruh aktivitas PID tetap diperbarui langsung secara lokal dari LK 1 Anda.'
              : !parsed.isJson || parsed.status === 404 || parsed.status === 405
              ? 'Mode luring/pratinjau statis aktif. Seluruh aktivitas PID telah disinkronkan secara lokal dari isian LK 1 Anda.'
              : data?.error ||
                'Server AI sedang tidak tersedia. Aktivitas lokal dari isian LK 1 tetap aktif digunakan.';

          if (!options?.silent) {
            onNotify(friendlyMsg, 'info');
          }
          return;
        }

        const merged = mergeAiClassroomPayload(media, data);
        onUpdateProject((prev) => {
          const customCards = (prev.interactiveClassroom?.flashcards ?? []).filter(
            (c) => c.category === 'Buatan Guru'
          );
          return {
            ...prev,
            interactiveClassroom: {
              ...merged,
              flashcards: [...merged.flashcards, ...customCards],
            },
          };
        });
        if (!options?.silent) {
          onNotify(
            'Seluruh aktivitas Interactive Classroom berhasil diperbarui sesuai isian Learning Media Studio (LK 1).',
            'success'
          );
        }
      } catch {
        const localFallback = deriveClassroomDataFromMedia(media);
        onUpdateProject((prev) => {
          const customCards = (prev.interactiveClassroom?.flashcards ?? []).filter(
            (c) => c.category === 'Buatan Guru'
          );
          return {
            ...prev,
            interactiveClassroom: {
              ...localFallback,
              flashcards: [...localFallback.flashcards, ...customCards],
            },
          };
        });
        if (!options?.silent) {
          onNotify(
            'Koneksi server AI sedang tidak tersedia. Seluruh aktivitas PID tetap diperbarui secara lokal dari LK 1 Anda.',
            'info'
          );
        }
      } finally {
        setIsSyncingAi(false);
      }
    },
    [media, onNotify, onUpdateProject, project]
  );

  // Auto-enrich Interactive Classroom with AI once per LK 1 signature for teacher-authored projects
  useEffect(() => {
    if (!project || !media || !onUpdateProject) return;
    if (project.isSampleIllustrative) return;
    if (!hasSubstantiveLk1Content(media)) return;
    if (classroomData.syncSource === 'lk1-ai') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const autoKey = `${project.id}|${mediaSignature}`;
    if (autoSyncedKeysRef.current.has(autoKey)) return;
    autoSyncedKeysRef.current.add(autoKey);

    void runAiClassroomSync({ silent: true });
  }, [project, media, mediaSignature, classroomData.syncSource, onUpdateProject, runAiClassroomSync]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && stageRef.current) {
        await stageRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      onNotify('Mode layar penuh tidak didukung pada jendela ini.', 'info');
    }
  };

  // Whiteboard redraw helper
  const redrawCanvas = (
    allStrokes: Stroke[],
    current?: Stroke | null,
    headerOverride?: string | null
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle dot grid for writing guide
    ctx.fillStyle = '#E2E8F0';
    for (let x = 28; x < canvas.width; x += 36) {
      for (let y = 28; y < canvas.height; y += 36) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Optional stamped LK 1 header bar on top of whiteboard
    const activeHeader = headerOverride !== undefined ? headerOverride : boardStampedHeader;
    if (activeHeader) {
      ctx.save();
      ctx.fillStyle = '#EFF6FF';
      ctx.fillRect(20, 16, canvas.width - 40, 56);
      ctx.strokeStyle = '#BFDBFE';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(20, 16, canvas.width - 40, 56);
      ctx.fillStyle = '#102C58';
      ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
      const displayHeader =
        activeHeader.length > 96 ? `${activeHeader.slice(0, 95)}…` : activeHeader;
      ctx.fillText(displayHeader, 36, 50);
      ctx.restore();
    }

    const list = current ? [...allStrokes, current] : allStrokes;
    for (const stroke of list) {
      if (stroke.points.length === 0) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.tool === 'eraser' ? '#FFFFFF' : stroke.color;
      ctx.lineWidth = stroke.tool === 'eraser' ? stroke.size * 3.5 : stroke.size;
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y + 0.1);
      } else {
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    if (activeTool === 'whiteboard' && !showMiniAppStage) {
      redrawCanvas(strokes);
    }
  }, [activeTool, strokes, boardStampedHeader, showMiniAppStage]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    isDrawingRef.current = true;
    activeStrokeRef.current = {
      tool: drawTool,
      color: penColor,
      size: penSize,
      points: [pt],
    };
    redrawCanvas(strokes, activeStrokeRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const pt = getCanvasPoint(e);
    activeStrokeRef.current.points.push(pt);
    redrawCanvas(strokes, activeStrokeRef.current);
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    isDrawingRef.current = false;
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, finished]);
    setRedoStack([]);
  };

  const handleUndo = () => {
    if (strokes.length === 0) return;
    const last = strokes[strokes.length - 1];
    setStrokes((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, last]);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const restored = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setStrokes((prev) => [...prev, restored]);
  };

  const handleClearCanvas = () => {
    setStrokes([]);
    setRedoStack([]);
    setBoardStampedHeader(null);
  };

  const handleSaveWhiteboardPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      downloadBlob(blob, `papan-interaktif-${Date.now()}.png`);
      onNotify('Gambar papan tulis berhasil disimpan (PNG).', 'success');
    }, 'image/png');
  };

  // Timer tick effect
  useEffect(() => {
    if (!timerRunning) return;
    if (timerSeconds <= 0) {
      setTimerRunning(false);
      playSoftBell();
      onNotify('Waktu aktivitas kelas selesai!', 'info');
      return;
    }
    const id = window.setInterval(() => {
      setTimerSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSeconds, onNotify]);

  // Counting helpers
  const expectedCountAnswer =
    countOp === '+' ? countA + countB : countOp === '-' ? countA - countB : countA * countB;

  const generateNewCountingProblem = (op = countOp) => {
    let a = Math.floor(Math.random() * 9) + 2;
    let b = Math.floor(Math.random() * 8) + 1;
    if (op === '-' && b > a) {
      [a, b] = [b, a];
    }
    if (op === '×') {
      a = Math.floor(Math.random() * 6) + 2;
      b = Math.floor(Math.random() * 6) + 2;
    }
    setCountA(a);
    setCountB(b);
    setCountInput('');
    setCountFeedback('idle');
  };

  const checkCountingAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(countInput);
    if (!countInput.trim() || Number.isNaN(numeric)) return;
    if (numeric === expectedCountAnswer) {
      setCountFeedback('correct');
      setCountScore((s) => s + 1);
    } else {
      setCountFeedback('wrong');
    }
  };

  // Fraction comparison helper
  const valA = numA / denA;
  const valB = numB / denB;
  const fractionRelation =
    Math.abs(valA - valB) < 0.0001
      ? '='
      : valA > valB
      ? '>'
      : '<';

  // Randomizer handler
  const handlePickRandomNumber = () => {
    const min = Math.min(randMin, randMax);
    const max = Math.max(randMin, randMax);
    const pool: number[] = [];
    for (let n = min; n <= max; n++) {
      if (!noRepeat || !pickedHistory.includes(n)) {
        pool.push(n);
      }
    }
    if (pool.length === 0) {
      onNotify('Semua nomor dalam rentang sudah terpanggil. Klik Reset Riwayat.', 'info');
      return;
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setPickedNumber(chosen);
    setPickedHistory((prev) => [chosen, ...prev]);
  };

  const formatClock = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const selectedShape =
    GEOMETRY_SHAPES.find((s) => s.id === selectedShapeId) ?? GEOMETRY_SHAPES[0];

  const safeQuizIndex = quizQuestions.length > 0 ? quizIndex % quizQuestions.length : 0;
  const currentQuestion = quizQuestions[safeQuizIndex] ?? {
    id: 'fallback-q',
    question: 'Belum ada pertanyaan kuis.',
    options: ['Pilihan A', 'Pilihan B'],
    correctIndex: 0,
    explanation: 'Isi Learning Media Studio untuk menyusun soal kuis otomatis.',
  };

  const safeCardIndex = displayedCards.length > 0 ? cardIndex % displayedCards.length : 0;
  const activeCard = displayedCards[safeCardIndex];

  // Pie slice SVG helper for fractions
  const renderFractionPie = (num: number, den: number, fill: string) => {
    const cx = 80;
    const cy = 80;
    const r = 70;
    if (den === 1) {
      return (
        <svg viewBox="0 0 160 160" className="h-36 w-36">
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill={num >= 1 ? fill : '#F1F5F9'}
            stroke="#102C58"
            strokeWidth="2.5"
          />
        </svg>
      );
    }

    const slices = Array.from({ length: den }, (_, i) => {
      const startAngle = (i * 2 * Math.PI) / den - Math.PI / 2;
      const endAngle = ((i + 1) * 2 * Math.PI) / den - Math.PI / 2;
      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
      const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      return (
        <path
          key={i}
          d={d}
          fill={i < num ? fill : '#F1F5F9'}
          stroke="#102C58"
          strokeWidth="2"
        />
      );
    });

    return (
      <svg viewBox="0 0 160 160" className="h-36 w-36" aria-label={`Diagram lingkaran ${num} per ${den}`}>
        {slices}
      </svg>
    );
  };

  return (
    <div
      ref={stageRef}
      className={`space-y-5 ${
        isFullscreen ? 'min-h-screen overflow-y-auto bg-[#F8FAFC] p-6' : ''
      }`}
    >
      {/* Header + Fullscreen toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#2563EB]">
            Modul 02 · Papan Interaktif Digital (PID) · Tersinkronisasi dari LK 1
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#102C58]">Interactive Classroom</h1>
          <p className="mt-1 text-sm text-slate-600">
            Seluruh aktivitas PID otomatis menyesuaikan isian terbaru dari <strong>Learning Media Studio (LK 1)</strong> proyek aktif Anda.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleFullscreen}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#102C58] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C2245] whitespace-nowrap shrink-0"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="h-4 w-4" />
              Keluar Layar Penuh
            </>
          ) : (
            <>
              <Maximize2 className="h-4 w-4" />
              Mode Layar Penuh PID
            </>
          )}
        </button>
      </div>

      {/* Live LK 1 Sync Banner */}
      <section
        data-testid="lk1-sync-banner"
        className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#102C58]">
                <BookOpen className="h-4 w-4 text-[#2563EB]" />
                Sumber Materi: Learning Media Studio (LK 1)
              </span>
              <span className="text-slate-400">·</span>
              {isSyncingAi ? (
                <span className="inline-flex items-center gap-1.5 text-[#2563EB]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Menyelaraskan aktivitas dengan AI dari LK 1…
                </span>
              ) : classroomData.syncSource === 'lk1-ai' ? (
                <span className="inline-flex items-center gap-1 text-[#16A34A]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Tersinkronisasi otomatis (AI + LK 1)
                </span>
              ) : classroomData.syncSource === 'lk1-local' ? (
                <span className="inline-flex items-center gap-1 text-[#16A34A]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Tersinkronisasi langsung dari LK 1
                </span>
              ) : (
                <span className="text-slate-600">Mode Bawaan (LK 1 belum diisi)</span>
              )}
            </div>

            <h2 className="text-base font-bold text-[#102C58]">
              {media?.title?.trim() || media?.subjectTopic?.trim() || 'Belum ada judul media di LK 1'}
            </h2>
            <p className="text-xs text-slate-700">
              <strong>{classroomData.lessonSummary}</strong>
              {media?.learningObjective?.trim() ? ` — ${media.learningObjective.trim()}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {project && media && hasSubstantiveLk1Content(media) && (
              <button
                type="button"
                disabled={isSyncingAi}
                onClick={() => void runAiClassroomSync({ silent: false })}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 whitespace-nowrap"
              >
                {isSyncingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Perbarui Aktivitas dari LK 1 (AI)
              </button>
            )}
            {onOpenPresentation && (
              <button
                type="button"
                onClick={onOpenPresentation}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#102C58] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0C2245] whitespace-nowrap"
              >
                <MonitorPlay className="h-3.5 w-3.5 text-[#F5B82E]" />
                Buka Presentasi Interaktif
              </button>
            )}
            {onOpenMediaStudio && (
              <button
                type="button"
                onClick={onOpenMediaStudio}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#102C58] hover:bg-slate-50 whitespace-nowrap"
              >
                Ubah Isian LK 1
              </button>
            )}
          </div>
        </div>

        {syncError && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>{syncError}</span>
          </div>
        )}

        {detectedMiniAppHtml && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-blue-200/80 pt-3">
            <div className="flex items-center gap-2 text-xs text-[#102C58]">
              <Code2 className="h-4 w-4 text-[#2563EB]" />
              <span>
                <strong>Mini App HTML dari LK 1</strong> tersedia untuk ditampilkan langsung di layar PID ini.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowMiniAppStage((v) => !v)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                showMiniAppStage
                  ? 'border border-slate-300 bg-white text-[#102C58] hover:bg-slate-50'
                  : 'bg-[#102C58] text-white hover:bg-[#0C2245]'
              }`}
            >
              {showMiniAppStage ? 'Kembali ke 10 Alat PID' : 'Jalankan Mini App LK 1 di PID'}
            </button>
          </div>
        )}
      </section>

      {/* Optional Mini App Stage from Learning Media Studio */}
      {showMiniAppStage && detectedMiniAppHtml ? (
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#102C58]">
                Mini App Interaktif Hasil Learning Media Studio
              </h2>
              <p className="text-xs text-slate-600">
                Dijalankan terisolasi langsung di Papan Interaktif Digital (PID) berdasarkan kode HTML pada LK 1.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMiniAppStage(false)}
              className="min-h-9 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Tutup Mini App
            </button>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
            <iframe
              title="Mini App LK 1 di Interactive Classroom"
              sandbox="allow-scripts"
              srcDoc={detectedMiniAppHtml}
              className={`w-full border-0 ${isFullscreen ? 'h-[74vh]' : 'h-[560px]'}`}
            />
          </div>
        </section>
      ) : (
        <>
          {/* Tool Selector Strip */}
          <div
            role="tablist"
            aria-label="Alat Interactive Classroom"
            className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-white p-2 sm:grid-cols-5"
          >
            {TOOL_TABS.map((tool) => {
              const Icon = tool.icon;
              const active = activeTool === tool.id;
              const isRecommended = classroomData.recommendedTool === tool.id && classroomData.syncSource !== 'default';
              return (
                <button
                  key={tool.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTool(tool.id)}
                  className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : isRecommended
                      ? 'bg-blue-50 text-[#102C58] ring-1 ring-blue-200 hover:bg-blue-100/70'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tool.label}</span>
                </button>
              );
            })}
          </div>

          {/* 1. DIGITAL WHITEBOARD */}
          {activeTool === 'whiteboard' && (
            <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
              {media && hasSubstantiveLk1Content(media) && (
                <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50/80 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-slate-700 space-y-0.5">
                    <p className="font-bold text-[#102C58]">
                      Pemantik Papan (dari LK 1): {classroomData.whiteboardPrompt}
                    </p>
                    {media.classroomStrategy.trim() && (
                      <p className="text-slate-600 line-clamp-2">
                        Alur Kelas: {media.classroomStrategy.trim()}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const prefix = (media.title || media.subjectTopic).trim();
                      const stamp =
                        prefix && !classroomData.whiteboardPrompt.toLowerCase().includes(prefix.toLowerCase())
                          ? `${prefix} — ${classroomData.whiteboardPrompt}`
                          : classroomData.whiteboardPrompt;
                      setBoardStampedHeader(stamp);
                      onNotify('Pemantik LK 1 ditampilkan di bagian atas papan tulis.', 'info');
                    }}
                    className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#102C58] hover:bg-slate-100 whitespace-nowrap shrink-0"
                  >
                    Tulis Pemantik di Papan
                  </button>
                </div>
              )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDrawTool('pen')}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold ${
                  drawTool === 'pen'
                    ? 'border-[#2563EB] bg-[#2563EB] text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <PenTool className="h-4 w-4" />
                Pena
              </button>
              <button
                type="button"
                onClick={() => setDrawTool('eraser')}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold ${
                  drawTool === 'eraser'
                    ? 'border-[#2563EB] bg-[#2563EB] text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <Eraser className="h-4 w-4" />
                Penghapus
              </button>

              <div className="flex items-center gap-1.5 border-l border-slate-200 pl-2">
                {PEN_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    aria-label={`Warna pena ${c.label}`}
                    onClick={() => {
                      setPenColor(c.value);
                      setDrawTool('pen');
                    }}
                    className={`h-8 w-8 rounded-full border-2 transition-transform ${
                      penColor === c.value && drawTool === 'pen'
                        ? 'scale-110 border-[#F5B82E] ring-2 ring-[#102C58]/30'
                        : 'border-slate-200'
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2 border-l border-slate-200 pl-2">
                <label htmlFor="wb-size" className="text-xs font-medium text-slate-600 tabular-nums">
                  Tebal: {penSize}px
                </label>
                <input
                  id="wb-size"
                  type="range"
                  min={2}
                  max={18}
                  value={penSize}
                  onChange={(e) => setPenSize(Number(e.target.value))}
                  className="w-24 accent-[#2563EB]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={strokes.length === 0}
                aria-label="Urungkan goresan"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <Undo2 className="h-4 w-4" />
                Undo
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                aria-label="Ulangi goresan"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <Redo2 className="h-4 w-4" />
                Redo
              </button>
              <button
                type="button"
                onClick={handleClearCanvas}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                Bersihkan
              </button>
              <button
                type="button"
                onClick={handleSaveWhiteboardPng}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#102C58] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0C2245]"
              >
                <Download className="h-4 w-4" />
                Simpan PNG
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
            <canvas
              ref={canvasRef}
              width={1120}
              height={540}
              data-testid="whiteboard-canvas"
              data-strokes={strokes.length}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="block h-[360px] w-full cursor-crosshair touch-none sm:h-[460px]"
            />
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            Dukungan penuh mouse, stylus, dan layar sentuh PID · Jumlah goresan aktif: {strokes.length}
          </p>
        </section>
      )}

      {/* 2. SIMULASI PECAHAN */}
      {activeTool === 'fractions' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-[#102C58]">
              Simulasi Perbandingan Pecahan Interaktif
            </h2>
            <p className="text-sm text-slate-600">
              {classroomData.fractionPreset.storyContext}
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-11 lg:items-center">
            {/* Fraction A */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#102C58]">Pecahan A</h3>
                <span className="font-mono text-2xl font-bold text-[#2563EB] tabular-nums">
                  {numA}/{denA}
                </span>
              </div>

              <div className="flex flex-col items-center gap-4">
                {renderFractionPie(numA, denA, '#2563EB')}
                {/* Bar model */}
                <div className="grid w-full overflow-hidden rounded-lg border-2 border-[#102C58]" style={{ gridTemplateColumns: `repeat(${denA}, minmax(0, 1fr))` }}>
                  {Array.from({ length: denA }, (_, i) => (
                    <div
                      key={i}
                      className={`h-8 border-r last:border-r-0 border-[#102C58] ${
                        i < numA ? 'bg-[#2563EB]' : 'bg-white'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <div>
                  <label htmlFor="frac-a-num" className="flex justify-between text-xs font-semibold text-slate-700 tabular-nums">
                    <span>Pembilang A</span>
                    <span>{numA}</span>
                  </label>
                  <input
                    id="frac-a-num"
                    type="range"
                    min={0}
                    max={denA}
                    value={numA}
                    onChange={(e) => setNumA(Number(e.target.value))}
                    className="mt-1 w-full accent-[#2563EB]"
                  />
                </div>
                <div>
                  <label htmlFor="frac-a-den" className="flex justify-between text-xs font-semibold text-slate-700 tabular-nums">
                    <span>Penyebut A (jumlah potongan)</span>
                    <span>{denA}</span>
                  </label>
                  <input
                    id="frac-a-den"
                    type="range"
                    min={1}
                    max={12}
                    value={denA}
                    onChange={(e) => {
                      const nextDen = Number(e.target.value);
                      setDenA(nextDen);
                      if (numA > nextDen) setNumA(nextDen);
                    }}
                    className="mt-1 w-full accent-[#102C58]"
                  />
                </div>
              </div>
            </div>

            {/* Comparison Symbol */}
            <div className="lg:col-span-1 flex flex-col items-center justify-center py-2">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#102C58] text-3xl font-extrabold text-[#F5B82E]">
                {fractionRelation}
              </div>
              <p className="mt-2 text-center text-xs font-semibold text-slate-600">
                {fractionRelation === '='
                  ? 'Senilai'
                  : fractionRelation === '>'
                  ? 'Lebih besar'
                  : 'Lebih kecil'}
              </p>
            </div>

            {/* Fraction B */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#102C58]">Pecahan B</h3>
                <span className="font-mono text-2xl font-bold text-[#D97706] tabular-nums">
                  {numB}/{denB}
                </span>
              </div>

              <div className="flex flex-col items-center gap-4">
                {renderFractionPie(numB, denB, '#F5B82E')}
                <div className="grid w-full overflow-hidden rounded-lg border-2 border-[#102C58]" style={{ gridTemplateColumns: `repeat(${denB}, minmax(0, 1fr))` }}>
                  {Array.from({ length: denB }, (_, i) => (
                    <div
                      key={i}
                      className={`h-8 border-r last:border-r-0 border-[#102C58] ${
                        i < numB ? 'bg-[#F5B82E]' : 'bg-white'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <div>
                  <label htmlFor="frac-b-num" className="flex justify-between text-xs font-semibold text-slate-700 tabular-nums">
                    <span>Pembilang B</span>
                    <span>{numB}</span>
                  </label>
                  <input
                    id="frac-b-num"
                    type="range"
                    min={0}
                    max={denB}
                    value={numB}
                    onChange={(e) => setNumB(Number(e.target.value))}
                    className="mt-1 w-full accent-[#D97706]"
                  />
                </div>
                <div>
                  <label htmlFor="frac-b-den" className="flex justify-between text-xs font-semibold text-slate-700 tabular-nums">
                    <span>Penyebut B (jumlah potongan)</span>
                    <span>{denB}</span>
                  </label>
                  <input
                    id="frac-b-den"
                    type="range"
                    min={1}
                    max={12}
                    value={denB}
                    onChange={(e) => {
                      const nextDen = Number(e.target.value);
                      setDenB(nextDen);
                      if (numB > nextDen) setNumB(nextDen);
                    }}
                    className="mt-1 w-full accent-[#102C58]"
                  />
                </div>
              </div>
            </div>
          </div>

          <p className="text-center text-sm font-medium text-slate-700 tabular-nums">
            Kesimpulan visual: <strong>{numA}/{denA}</strong> ({Math.round(valA * 100)}%) <strong>{fractionRelation}</strong> <strong>{numB}/{denB}</strong> ({Math.round(valB * 100)}%)
          </p>
        </section>
      )}

      {/* 3. AKTIVITAS BERHITUNG */}
      {activeTool === 'counting' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#102C58]">Aktivitas Berhitung Visual</h2>
              <p className="text-sm text-slate-600">
                {classroomData.countingPreset.storyContext}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {(['+', '-', '×'] as const).map((op) => (
                <button
                  key={op}
                  type="button"
                  onClick={() => {
                    setCountOp(op);
                    generateNewCountingProblem(op);
                  }}
                  className={`min-h-10 min-w-11 rounded-lg border text-base font-bold ${
                    countOp === op
                      ? 'border-[#2563EB] bg-[#2563EB] text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  {op}
                </button>
              ))}
              <span className="ml-2 text-sm font-bold text-[#16A34A] tabular-nums">
                Skor: {countScore}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center space-y-5">
            <div className="flex flex-wrap items-center justify-center gap-6">
              <div>
                <p className="text-xs font-semibold text-slate-500">Kelompok 1</p>
                <div className="mt-2 flex max-w-[220px] flex-wrap justify-center gap-1.5">
                  {Array.from({ length: countA }, (_, i) => (
                    <span key={i} className="h-7 w-7 rounded-md bg-[#2563EB]" />
                  ))}
                </div>
              </div>
              <span className="text-4xl font-extrabold text-[#102C58]">{countOp}</span>
              <div>
                <p className="text-xs font-semibold text-slate-500">Kelompok 2</p>
                <div className="mt-2 flex max-w-[220px] flex-wrap justify-center gap-1.5">
                  {Array.from({ length: countB }, (_, i) => (
                    <span key={i} className="h-7 w-7 rounded-md bg-[#F5B82E]" />
                  ))}
                </div>
              </div>
            </div>

            <p className="font-mono text-4xl font-extrabold text-[#102C58] tabular-nums">
              {countA} {countOp} {countB} = ?
            </p>

            <form onSubmit={checkCountingAnswer} className="mx-auto flex max-w-sm items-center gap-2">
              <input
                type="number"
                aria-label="Jawaban berhitung"
                value={countInput}
                onChange={(e) => {
                  setCountInput(e.target.value);
                  setCountFeedback('idle');
                }}
                placeholder="Ketik jawaban..."
                className="min-h-12 flex-1 rounded-lg border border-slate-300 bg-white px-4 text-center font-mono text-xl font-bold text-[#102C58] focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-12 rounded-lg bg-[#2563EB] px-5 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Periksa
              </button>
            </form>

            {countFeedback === 'correct' && (
              <p className="text-sm font-bold text-[#16A34A]">
                Hebat! Jawaban {expectedCountAnswer} benar.
              </p>
            )}
            {countFeedback === 'wrong' && (
              <p className="text-sm font-semibold text-amber-700">
                Hampir tepat! Coba hitung kembali balok warna di atas bersama-sama.
              </p>
            )}

            <button
              type="button"
              onClick={() => generateNewCountingProblem()}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Shuffle className="h-4 w-4" />
              Soal Baru
            </button>
          </div>
        </section>
      )}

      {/* 4. PENGENALAN BANGUN DATAR */}
      {activeTool === 'shapes' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#102C58]">Pengenalan Bangun Datar</h2>
              <p className="text-sm text-slate-600">
                Pilih bangun datar untuk mengamati jumlah sisi, sudut, rumus, dan contoh benda nyata di sekitar kelas.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {GEOMETRY_SHAPES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedShapeId(s.id)}
                  className={`min-h-10 rounded-lg border px-3.5 py-2 text-xs font-semibold ${
                    selectedShapeId === s.id
                      ? 'border-[#102C58] bg-[#102C58] text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2 md:items-center">
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 p-8">
              <svg
                viewBox="0 0 240 240"
                className="h-56 w-56 transition-transform"
                style={{ transform: `scale(${shapeScale / 100})` }}
                aria-label={`Ilustrasi bangun datar ${selectedShape.name}`}
              >
                {selectedShape.id === 'persegi' && (
                  <rect x="45" y="45" width="150" height="150" fill="#DBEAFE" stroke="#102C58" strokeWidth="5" />
                )}
                {selectedShape.id === 'persegi-panjang' && (
                  <rect x="25" y="65" width="190" height="110" fill="#DBEAFE" stroke="#102C58" strokeWidth="5" />
                )}
                {selectedShape.id === 'segitiga' && (
                  <polygon points="120,35 205,195 35,195" fill="#FEF3C7" stroke="#102C58" strokeWidth="5" />
                )}
                {selectedShape.id === 'lingkaran' && (
                  <circle cx="120" cy="120" r="80" fill="#DBEAFE" stroke="#102C58" strokeWidth="5" />
                )}
                {selectedShape.id === 'belah-ketupat' && (
                  <polygon points="120,30 205,120 120,210 35,120" fill="#FEF3C7" stroke="#102C58" strokeWidth="5" />
                )}
              </svg>

              <div className="mt-4 w-full max-w-xs">
                <label htmlFor="shape-scale" className="flex justify-between text-xs font-semibold text-slate-600 tabular-nums">
                  <span>Ukuran Visual</span>
                  <span>{shapeScale}%</span>
                </label>
                <input
                  id="shape-scale"
                  type="range"
                  min={60}
                  max={115}
                  value={shapeScale}
                  onChange={(e) => setShapeScale(Number(e.target.value))}
                  className="mt-1 w-full accent-[#2563EB]"
                />
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-2xl font-bold text-[#102C58]">{selectedShape.name}</h3>
              <p className="text-sm leading-relaxed text-slate-700">{selectedShape.description}</p>
              <dl className="grid grid-cols-2 gap-3 border-y border-slate-100 py-4 text-sm tabular-nums">
                <div>
                  <dt className="text-xs text-slate-500">Jumlah Sisi</dt>
                  <dd className="mt-0.5 text-lg font-bold text-[#102C58]">{selectedShape.sides}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Jumlah Titik Sudut</dt>
                  <dd className="mt-0.5 text-lg font-bold text-[#102C58]">{selectedShape.corners}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Rumus Luas</dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-[#2563EB]">
                    {selectedShape.formulaArea}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Rumus Keliling</dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-[#2563EB]">
                    {selectedShape.formulaPerimeter}
                  </dd>
                </div>
              </dl>
              <div>
                <p className="text-xs font-semibold text-slate-500">Contoh Benda di Sekitar Kita</p>
                <p className="mt-1 text-sm font-medium text-slate-800">{selectedShape.realWorld}</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. FLASHCARD */}
      {activeTool === 'flashcards' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#102C58]">Kartu Belajar (Flashcard)</h2>
              <p className="text-sm text-slate-600">
                Kartu otomatis disusun dari isian Learning Media Studio (LK 1). Ketuk kartu untuk membalik atau tambahkan kartu baru.
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              Kartu {safeCardIndex + 1} dari {displayedCards.length} · {activeCard?.category}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setCardFlipped((f) => !f)}
            className={`flex min-h-[220px] w-full flex-col items-center justify-center rounded-2xl border-2 p-8 text-center transition-colors ${
              cardFlipped
                ? 'border-[#2563EB] bg-blue-50/70 text-[#102C58]'
                : 'border-[#102C58] bg-[#102C58] text-white'
            }`}
          >
            <span className={`text-xs font-semibold ${cardFlipped ? 'text-[#2563EB]' : 'text-[#F5B82E]'}`}>
              {cardFlipped ? 'Sisi Jawaban · Ketuk untuk kembali' : 'Sisi Konsep · Ketuk untuk balik'}
            </span>
            <p className="mt-3 max-w-xl text-xl font-bold leading-snug sm:text-2xl">
              {cardFlipped ? activeCard?.back : activeCard?.front}
            </p>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setCardIndex((i) => (i - 1 + displayedCards.length) % displayedCards.length);
                  setCardFlipped(false);
                }}
                className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                onClick={() => {
                  setCardIndex((i) => (i + 1) % displayedCards.length);
                  setCardFlipped(false);
                }}
                className="min-h-10 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Kartu Berikutnya
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setCardIndex(Math.floor(Math.random() * displayedCards.length));
                setCardFlipped(false);
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Shuffle className="h-4 w-4" />
              Acak Kartu
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCardFront.trim() || !newCardBack.trim()) return;
              const next: FlashcardItem = {
                id: `fc-${Date.now()}`,
                front: newCardFront.trim(),
                back: newCardBack.trim(),
                category: 'Buatan Guru',
              };
              if (project && onUpdateProject) {
                const updatedCards = [...classroomData.flashcards, next];
                onUpdateProject((prev) => ({
                  ...prev,
                  interactiveClassroom: {
                    ...classroomData,
                    flashcards: updatedCards,
                  },
                }));
                setCardIndex(updatedCards.length - 1);
              } else {
                setLocalExtraCards((prev) => [...prev, next]);
                setCardIndex(displayedCards.length);
              }
              setCardFlipped(false);
              setNewCardFront('');
              setNewCardBack('');
              onNotify('Flashcard baru ditambahkan dan disimpan ke proyek.', 'success');
            }}
            className="grid gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-12"
          >
            <input
              type="text"
              value={newCardFront}
              onChange={(e) => setNewCardFront(e.target.value)}
              placeholder="Sisi depan (kata/soal)..."
              className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800"
            />
            <input
              type="text"
              value={newCardBack}
              onChange={(e) => setNewCardBack(e.target.value)}
              placeholder="Sisi belakang (arti/penjelasan)..."
              className="sm:col-span-6 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex min-h-10 items-center justify-center gap-1 rounded-lg bg-[#102C58] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0C2245]"
            >
              <Plus className="h-4 w-4" />
              Tambah
            </button>
          </form>
        </section>
      )}

      {/* 6. PERMAINAN MENCOCOKKAN */}
      {activeTool === 'matching' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#102C58]">Permainan Mencocokkan Pasangan</h2>
              <p className="text-sm text-slate-600">
                Pilih satu konsep di kolom kiri, lalu ketuk penjelasan yang tepat di kolom kanan.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                Cocok: {matchedIds.length}/{matchingPairs.length} · Percobaan: {matchAttempts}
              </span>
              <button
                type="button"
                onClick={() => {
                  setMatchedIds([]);
                  setSelectedLeft(null);
                  setMatchError(null);
                  setMatchAttempts(0);
                  setRightOrder((prev) => [...prev].reverse());
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Ulangi
              </button>
            </div>
          </div>

          {matchError && (
            <p className="text-sm font-medium text-amber-700">{matchError}</p>
          )}
          {matchedIds.length === matchingPairs.length && matchingPairs.length > 0 && (
            <p className="text-sm font-bold text-[#16A34A]">
              Luar biasa! Seluruh {matchingPairs.length} pasangan berhasil dicocokkan dengan tepat.
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-500">Kolom Konsep</p>
              {matchingPairs.map((item) => {
                const isMatched = matchedIds.includes(item.id);
                const isSelected = selectedLeft === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isMatched}
                    onClick={() => {
                      setSelectedLeft(item.id);
                      setMatchError(null);
                    }}
                    className={`min-h-12 w-full rounded-xl border px-4 py-3 text-left text-sm font-bold transition-colors ${
                      isMatched
                        ? 'border-[#16A34A] bg-green-50 text-[#16A34A]'
                        : isSelected
                        ? 'border-[#2563EB] bg-[#2563EB] text-white'
                        : 'border-slate-300 bg-white text-[#102C58] hover:border-[#2563EB]'
                    }`}
                  >
                    {isMatched ? `✓ ${item.left}` : item.left}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-500">Kolom Penjelasan</p>
              {rightOrder.map((item) => {
                const isMatched = matchedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isMatched || !selectedLeft}
                    onClick={() => {
                      if (!selectedLeft) return;
                      setMatchAttempts((a) => a + 1);
                      if (selectedLeft === item.id) {
                        setMatchedIds((prev) => [...prev, item.id]);
                        setSelectedLeft(null);
                        setMatchError(null);
                      } else {
                        setMatchError('Pasangan belum tepat. Amati kembali arti konsep yang dipilih!');
                      }
                    }}
                    className={`min-h-12 w-full rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                      isMatched
                        ? 'border-[#16A34A] bg-green-50 text-[#16A34A]'
                        : selectedLeft
                        ? 'border-slate-300 bg-white text-slate-800 hover:border-[#2563EB] hover:bg-blue-50/40'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    {item.right}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 7. AKTIVITAS MENYUSUN KATA */}
      {activeTool === 'wordbuilder' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#102C58]">Aktivitas Menyusun Kata (Literasi)</h2>
              <p className="text-sm text-slate-600">
                Ketuk kartu huruf secara berurutan untuk membentuk kata sesuai petunjuk.
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              Kata {safeWordIndex + 1} dari {wordBuilderItems.length}
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center space-y-5">
            <p className="text-sm font-medium text-slate-700">
              Petunjuk: <strong>{currentWordItem.hint}</strong>
            </p>

            {/* Answer slots */}
            <div className="flex flex-wrap justify-center gap-2">
              {currentWordItem.word.split('').map((_, idx) => (
                <div
                  key={idx}
                  className="flex h-12 w-12 items-center justify-center rounded-lg border-2 border-[#102C58] bg-white font-mono text-xl font-extrabold text-[#102C58]"
                >
                  {builtWord[idx] ?? ''}
                </div>
              ))}
            </div>

            {/* Scrambled letter buttons */}
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              {scrambledLetters.map((letter, idx) => {
                const used = pickedTileIndexes.includes(idx);
                return (
                  <button
                    key={`${safeWordIndex}-${idx}`}
                    type="button"
                    disabled={used}
                    onClick={() => setPickedTileIndexes((prev) => [...prev, idx])}
                    className={`h-12 w-12 rounded-xl border text-lg font-extrabold transition-colors ${
                      used
                        ? 'border-slate-200 bg-slate-200 text-slate-400'
                        : 'border-[#2563EB] bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>

            {builtWord.length === currentWordItem.word.length && (
              <p
                className={`text-sm font-bold ${
                  builtWord === currentWordItem.word ? 'text-[#16A34A]' : 'text-amber-700'
                }`}
              >
                {builtWord === currentWordItem.word
                  ? `Benar! Kata yang terbentuk adalah ${currentWordItem.word}.`
                  : 'Susunan huruf belum tepat. Ketuk Hapus atau Ulangi untuk mencoba lagi.'}
              </p>
            )}

            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setPickedTileIndexes((prev) => prev.slice(0, -1))}
                disabled={pickedTileIndexes.length === 0}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"
              >
                Hapus 1 Huruf
              </button>
              <button
                type="button"
                onClick={() => setPickedTileIndexes([])}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Ulangi Kata Ini
              </button>
              <button
                type="button"
                onClick={() => {
                  setWordIndex((i) => (i + 1) % wordBuilderItems.length);
                  setPickedTileIndexes([]);
                }}
                className="min-h-10 rounded-lg bg-[#102C58] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C2245]"
              >
                Kata Berikutnya
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 8. KUIS DENGAN UMPAN BALIK */}
      {activeTool === 'quiz' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#102C58]">Kuis Kelas dengan Umpan Balik Langsung</h2>
              <p className="text-sm text-slate-600">
                Gunakan di akhir pelajaran untuk mengecek pemahaman murid disertai pembahasan yang ramah anak.
              </p>
            </div>
            <span className="text-xs font-bold text-[#102C58] tabular-nums">
              Skor: {quizScore}/{quizQuestions.length}
            </span>
          </div>

          {quizFinished ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center space-y-4">
              <p className="text-xs font-semibold text-[#16A34A]">Sesi Kuis Selesai</p>
              <p className="text-3xl font-extrabold text-[#102C58] tabular-nums">
                {quizScore} / {quizQuestions.length} Jawaban Benar
              </p>
              <p className="mx-auto max-w-md text-sm text-slate-600">
                Apresiasi seluruh murid yang sudah berani mencoba dan berdiskusi. Diskusikan kembali soal yang masih menantang.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuizIndex(0);
                  setSelectedOption(null);
                  setQuizScore(0);
                  setQuizFinished(false);
                }}
                className="min-h-10 rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Mulai Kuis dari Awal
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs font-semibold text-slate-500 tabular-nums">
                Pertanyaan {safeQuizIndex + 1} dari {quizQuestions.length}
              </p>
              <h3 className="text-lg font-bold leading-snug text-[#102C58]">
                {currentQuestion.question}
              </h3>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {currentQuestion.options.map((opt, idx) => {
                  const answered = selectedOption !== null;
                  const isCorrect = idx === currentQuestion.correctIndex;
                  const isChosen = idx === selectedOption;
                  let style = 'border-slate-300 bg-white text-slate-800 hover:border-[#2563EB]';
                  if (answered) {
                    if (isCorrect) style = 'border-[#16A34A] bg-green-50 text-[#16A34A] font-bold';
                    else if (isChosen) style = 'border-red-400 bg-red-50 text-red-700';
                    else style = 'border-slate-200 bg-slate-50 text-slate-500';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => {
                        setSelectedOption(idx);
                        if (idx === currentQuestion.correctIndex) {
                          setQuizScore((s) => s + 1);
                        }
                      }}
                      className={`min-h-12 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${style}`}
                    >
                      {String.fromCharCode(65 + idx)}. {opt}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <p
                    className={`text-sm font-bold ${
                      selectedOption === currentQuestion.correctIndex
                        ? 'text-[#16A34A]'
                        : 'text-amber-700'
                    }`}
                  >
                    {selectedOption === currentQuestion.correctIndex
                      ? 'Tepat sekali!'
                      : 'Belum tepat, mari lihat pembahasannya:'}
                  </p>
                  <p className="text-sm text-slate-700">{currentQuestion.explanation}</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (safeQuizIndex + 1 < quizQuestions.length) {
                        setQuizIndex((i) => i + 1);
                        setSelectedOption(null);
                      } else {
                        setQuizFinished(true);
                      }
                    }}
                    className="min-h-10 rounded-lg bg-[#102C58] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C2245]"
                  >
                    {safeQuizIndex + 1 < quizQuestions.length
                      ? 'Soal Berikutnya'
                      : 'Lihat Hasil Akhir'}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 9. RANDOM NUMBER PICKER */}
      {activeTool === 'randomizer' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-[#102C58]">Pengacak Nomor Absen Murid</h2>
            <p className="text-sm text-slate-600">
              Pilih nomor giliran maju ke PID secara adil dan merata tanpa mengulang nomor yang sudah dipanggil.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 md:items-center">
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-[#102C58] p-8 text-white">
              <p className="text-xs font-semibold text-[#F5B82E]">Nomor Terpilih</p>
              <p className="mt-2 font-mono text-7xl font-extrabold tabular-nums">
                {pickedNumber !== null ? pickedNumber : '—'}
              </p>
              <button
                type="button"
                onClick={handlePickRandomNumber}
                className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#F5B82E] px-6 py-2.5 text-sm font-bold text-[#102C58] hover:bg-[#E0A21A]"
              >
                <Dices className="h-5 w-5" />
                Acak Nomor Sekarang
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rand-min" className="block text-xs font-semibold text-slate-700">
                    Nomor Awal
                  </label>
                  <input
                    id="rand-min"
                    type="number"
                    min={1}
                    max={100}
                    value={randMin}
                    onChange={(e) => setRandMin(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="rand-max" className="block text-xs font-semibold text-slate-700">
                    Nomor Akhir (Jumlah Murid)
                  </label>
                  <input
                    id="rand-max"
                    type="number"
                    min={1}
                    max={100}
                    value={randMax}
                    onChange={(e) => setRandMax(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={noRepeat}
                  onChange={(e) => setNoRepeat(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                />
                Jangan ulangi nomor yang sudah terpanggil
              </label>

              <div className="border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-600 tabular-nums">
                    Riwayat Terpanggil ({pickedHistory.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPickedHistory([]);
                      setPickedNumber(null);
                    }}
                    className="text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    Reset Riwayat
                  </button>
                </div>
                <p className="mt-2 font-mono text-sm text-slate-700 tabular-nums">
                  {pickedHistory.length > 0 ? pickedHistory.join(' · ') : 'Belum ada nomor dipanggil'}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 10. CLASSROOM TIMER */}
      {activeTool === 'timer' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-[#102C58]">Pengatur Waktu Kelas (Classroom Timer)</h2>
            <p className="text-sm text-slate-600">
              Tampilkan hitung mundur besar agar murid mudah mengatur waktu diskusi kelompok atau latihan mandiri.
            </p>
          </div>

          <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-[#102C58] p-8 text-white">
            <p className="font-mono text-6xl font-extrabold tracking-tight tabular-nums sm:text-7xl">
              {formatClock(timerSeconds)}
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#F5B82E] px-6 py-2.5 text-sm font-bold text-[#102C58] hover:bg-[#E0A21A]"
              >
                {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {timerRunning ? 'Jeda' : 'Mulai'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSeconds(customMinutes * 60);
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/25 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Preset Cepat:</span>
              {[1, 3, 5, 10, 15].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setCustomMinutes(mins);
                    setTimerSeconds(mins * 60);
                  }}
                  className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 tabular-nums"
                >
                  {mins} menit
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="custom-timer-min" className="text-xs font-semibold text-slate-600">
                Atur menit:
              </label>
              <input
                id="custom-timer-min"
                type="number"
                min={1}
                max={60}
                value={customMinutes}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(60, Number(e.target.value) || 1));
                  setCustomMinutes(val);
                  setTimerRunning(false);
                  setTimerSeconds(val * 60);
                }}
                className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm tabular-nums"
              />
            </div>
          </div>
        </section>
      )}
        </>
      )}
    </div>
  );
};
