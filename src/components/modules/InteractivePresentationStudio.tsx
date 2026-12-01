import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dices,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Gamepad2,
  Maximize2,
  Minimize2,
  Pause,
  PenTool,
  Play,
  Presentation,
  RotateCcw,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { GEOMETRY_SHAPES } from '../../data/sampleData';
import type {
  MatchingPairItem,
  PresentationSlideType,
  PresentationThemeId,
  StudioProject,
} from '../../types/studio';
import { downloadTextFile, sanitizeFilename } from '../../utils/download';
import {
  buildInteractivePresentationDeck,
  exportInteractivePresentationHtml,
} from '../../utils/presentationBuilder';
import { generateWordScrambleLetters } from '../../utils/projectUtils';
import { EduGameSlide } from './presentation/EduGameSlide';
import { OfflineLkpdSlide } from './presentation/OfflineLkpdSlide';

interface InteractivePresentationStudioProps {
  project: StudioProject;
  onOpenMediaStudio: () => void;
  onOpenClassroom: () => void;
  onNotify: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

interface OverlayStroke {
  points: Array<{ x: number; y: number }>;
}

function shufflePairs(items: MatchingPairItem[]): MatchingPairItem[] {
  if (items.length <= 1) return [...items];
  return [...items.slice(2), ...items.slice(0, 2)].reverse();
}

export const InteractivePresentationStudio: React.FC<InteractivePresentationStudioProps> = ({
  project,
  onOpenMediaStudio,
  onOpenClassroom,
  onNotify,
}) => {
  const deck = useMemo(() => buildInteractivePresentationDeck(project), [project]);

  const [themeId, setThemeId] = useState<PresentationThemeId>('navy-editorial');
  const [disabledSlideIds, setDisabledSlideIds] = useState<string[]>([]);
  const [slideIndex, setSlideIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showTeacherNotes, setShowTeacherNotes] = useState(true);
  const [revealPemantik, setRevealPemantik] = useState(true);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);

  // Presenter Stage Ref
  const presenterRef = useRef<HTMLDivElement | null>(null);

  // Live slide pen annotation overlay
  const [annotateMode, setAnnotateMode] = useState(false);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [overlayStrokes, setOverlayStrokes] = useState<OverlayStroke[]>([]);
  const activeOverlayStrokeRef = useRef<OverlayStroke | null>(null);
  const isDrawingOverlayRef = useRef(false);

  // Presenter mini-tools: Randomizer & Timer
  const [randMax, setRandMax] = useState(28);
  const [pickedStudent, setPickedStudent] = useState<number | null>(null);
  const [showRandBox, setShowRandBox] = useState(false);

  const [timerSec, setTimerSec] = useState(deck.classroom.timerDefaultMinutes * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Interactive visual lab state
  const initialLabMode =
    deck.classroom.recommendedTool === 'shapes'
      ? 'shapes'
      : deck.classroom.recommendedTool === 'counting'
      ? 'counting'
      : 'fractions';
  const [labMode, setLabMode] = useState<'fractions' | 'counting' | 'shapes'>(initialLabMode);
  const [numA, setNumA] = useState(deck.classroom.fractionPreset.numA);
  const [denA, setDenA] = useState(deck.classroom.fractionPreset.denA);
  const [numB, setNumB] = useState(deck.classroom.fractionPreset.numB);
  const [denB, setDenB] = useState(deck.classroom.fractionPreset.denB);
  const [countOp, setCountOp] = useState<'+' | '-' | '×'>(deck.classroom.countingPreset.op);
  const [countA, setCountA] = useState(deck.classroom.countingPreset.a);
  const [countB, setCountB] = useState(deck.classroom.countingPreset.b);
  const [countAnswer, setCountAnswer] = useState('');
  const [countResult, setCountResult] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [shapeId, setShapeId] = useState(
    deck.classroom.highlightedShapeId ?? GEOMETRY_SHAPES[0].id
  );

  // Interactive Flashcards state
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  // Interactive Matching state
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [rightPairs, setRightPairs] = useState<MatchingPairItem[]>(() =>
    shufflePairs(deck.classroom.matchingPairs)
  );

  // Interactive Word Builder state
  const [wordIdx, setWordIdx] = useState(0);
  const [pickedTiles, setPickedTiles] = useState<number[]>([]);

  // Interactive Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  // Interactive Closing Understanding Check (Anonymous, BSAN-friendly)
  const [classCheck, setClassCheck] = useState({ paham: 0, latihan: 0, bantuan: 0 });

  const visibleSlides = useMemo(() => {
    const filtered = deck.slides.filter((s) => !disabledSlideIds.includes(s.id));
    return filtered.length > 0 ? filtered : [deck.slides[0]];
  }, [deck.slides, disabledSlideIds]);

  const safeSlideIndex = Math.min(slideIndex, Math.max(0, visibleSlides.length - 1));
  const currentSlide = visibleSlides[safeSlideIndex];

  // Reset interactive deck sub-states when project or LK 1 / PID data changes
  const deckKey = `${deck.projectId}|${deck.classroom.syncedFromSignature}|${deck.classroom.syncSource}|${deck.classroom.flashcards.length}`;
  useEffect(() => {
    setCompletedStepIds([]);
    setCardIdx(0);
    setCardFlipped(false);
    setSelectedLeft(null);
    setMatchedIds([]);
    setMatchError(null);
    setRightPairs(shufflePairs(deck.classroom.matchingPairs));
    setWordIdx(0);
    setPickedTiles([]);
    setQuizIdx(0);
    setQuizSelected(null);
    setQuizScore(0);
    setQuizDone(false);
    setNumA(deck.classroom.fractionPreset.numA);
    setDenA(deck.classroom.fractionPreset.denA);
    setNumB(deck.classroom.fractionPreset.numB);
    setDenB(deck.classroom.fractionPreset.denB);
    setCountOp(deck.classroom.countingPreset.op);
    setCountA(deck.classroom.countingPreset.a);
    setCountB(deck.classroom.countingPreset.b);
    setCountAnswer('');
    setCountResult('idle');
    setLabMode(
      deck.classroom.recommendedTool === 'shapes'
        ? 'shapes'
        : deck.classroom.recommendedTool === 'counting'
        ? 'counting'
        : 'fractions'
    );
    if (deck.classroom.highlightedShapeId) {
      setShapeId(deck.classroom.highlightedShapeId);
    }
    if (!timerRunning) {
      setTimerSec(deck.classroom.timerDefaultMinutes * 60);
    }
  }, [deckKey]);

  // Clear temporary pen strokes when switching slides
  useEffect(() => {
    setOverlayStrokes([]);
  }, [safeSlideIndex]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Keyboard navigation (ArrowLeft / ArrowRight)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        setSlideIndex((i) => Math.min(visibleSlides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visibleSlides.length]);

  // Mini Timer tick
  useEffect(() => {
    if (!timerRunning) return;
    if (timerSec <= 0) {
      setTimerRunning(false);
      onNotify('Waktu aktivitas presentasi telah habis!', 'info');
      return;
    }
    const id = window.setInterval(() => {
      setTimerSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSec, onNotify]);

  // Redraw annotation overlay canvas
  const redrawOverlay = (list: OverlayStroke[], current?: OverlayStroke | null) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const all = current ? [...list, current] : list;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 4;

    for (const stroke of all) {
      if (stroke.points.length === 0) continue;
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
    }
  };

  useEffect(() => {
    if (annotateMode || overlayStrokes.length > 0) {
      redrawOverlay(overlayStrokes);
    }
  }, [annotateMode, overlayStrokes]);

  const getOverlayPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = overlayCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && presenterRef.current) {
        await presenterRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      onNotify('Mode layar penuh tidak didukung pada jendela ini.', 'info');
    }
  };

  const handleDownloadOfflineHtml = () => {
    const html = exportInteractivePresentationHtml(
      deck,
      themeId,
      visibleSlides.map((s) => s.id)
    );
    downloadTextFile(
      html,
      `${sanitizeFilename(deck.mediaTitle, 'presentasi-interaktif')}-pid.html`,
      'text/html;charset=utf-8'
    );
    onNotify(
      'Presentasi Interaktif (.html luring) berhasil diunduh dan siap dibuka langsung di PID tanpa internet.',
      'success'
    );
  };

  const toggleSlideIncluded = (id: string) => {
    setDisabledSlideIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (deck.slides.length - prev.length <= 1) {
        onNotify('Minimal 1 slide harus tetap aktif dalam presentasi.', 'warning');
        return prev;
      }
      return [...prev, id];
    });
  };

  const jumpToSlideType = (type: PresentationSlideType) => {
    const targetSlide = deck.slides.find((s) => s.type === type);
    if (!targetSlide) return;
    if (disabledSlideIds.includes(targetSlide.id)) {
      const nextDisabled = disabledSlideIds.filter((id) => id !== targetSlide.id);
      setDisabledSlideIds(nextDisabled);
      const nextVisible = deck.slides.filter((s) => !nextDisabled.includes(s.id));
      const idx = nextVisible.findIndex((s) => s.id === targetSlide.id);
      if (idx >= 0) setSlideIndex(idx);
      return;
    }
    const idx = visibleSlides.findIndex((s) => s.id === targetSlide.id);
    if (idx >= 0) setSlideIndex(idx);
  };

  const formatTimer = (total: number) => {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Derived active items with safe indexing
  const cards = deck.classroom.flashcards;
  const safeCardIdx = cards.length > 0 ? cardIdx % cards.length : 0;
  const currentCard = cards[safeCardIdx];

  const words = deck.classroom.wordBuilderItems;
  const safeWordIdx = words.length > 0 ? wordIdx % words.length : 0;
  const currentWord = words[safeWordIdx] ?? {
    word: 'BELAJAR',
    hint: 'Kegiatan menambah pengetahuan di kelas.',
  };
  const scrambledWord = generateWordScrambleLetters(currentWord.word, safeWordIdx);
  const builtWord = pickedTiles.map((idx) => scrambledWord[idx]).join('');

  const questions = deck.classroom.quizQuestions;
  const safeQuizIdx = questions.length > 0 ? quizIdx % questions.length : 0;
  const currentQuiz = questions[safeQuizIdx];

  const selectedShape = GEOMETRY_SHAPES.find((s) => s.id === shapeId) ?? GEOMETRY_SHAPES[0];

  const valA = numA / denA;
  const valB = numB / denB;
  const fracRelation = Math.abs(valA - valB) < 0.0001 ? '=' : valA > valB ? '>' : '<';
  const expectedCount =
    countOp === '+' ? countA + countB : countOp === '-' ? countA - countB : countA * countB;

  const lessonSteps =
    deck.templateBlocks.length > 0
      ? deck.templateBlocks
      : [
          {
            id: 'auto-step-1',
            section: 'Tahap 1 · Pemantik',
            heading: 'Apersepsi & Pengalaman Nyata',
            body: deck.classroom.whiteboardPrompt,
            teacherNote: 'Ajak murid menceritakan pengalaman sehari-hari yang dekat dengan topik.',
          },
          {
            id: 'auto-step-2',
            section: 'Tahap 2 · Eksplorasi',
            heading: `Aktivitas ${deck.mediaType}`,
            body: deck.classroomStrategy || deck.learningObjective,
            teacherNote: 'Libatkan murid bergantian menyentuh layar PID menggunakan Pengacak Absen.',
          },
          {
            id: 'auto-step-3',
            section: 'Tahap 3 · Penguatan',
            heading: 'Latihan Interaktif & Refleksi',
            body: 'Uji pemahaman melalui Flashcard, Mencocokkan, Susun Kata, dan Kuis ramah anak.',
            teacherNote: 'Pastikan alternatif luring siap bila listrik atau internet terganggu.',
          },
        ];

  const stageThemeClass =
    themeId === 'bright-pid'
      ? 'border-blue-200 bg-gradient-to-br from-white via-blue-50/40 to-white'
      : themeId === 'high-contrast'
      ? 'border-2 border-[#102C58] bg-white'
      : 'border-slate-200 bg-white';

  const totalCheckVotes = classCheck.paham + classCheck.latihan + classCheck.bantuan;

  return (
    <div className="space-y-5">
      {/* Module Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#2563EB]">
            Modul 03 · Gabungan Learning Media Studio (LK 1) & Interactive Classroom (PID)
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#102C58]">Presentasi Interaktif</h1>
          <p className="mt-1 text-sm text-slate-600">
            Slide presentasi siap tayang yang otomatis menggabungkan rancangan <strong>LK 1</strong> dengan aktivitas interaktif <strong>PID</strong>—dapat langsung dimainkan di kelas atau diunduh sebagai berkas HTML luring.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => jumpToSlideType('edu-game')}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#102C58] hover:bg-slate-50 whitespace-nowrap"
          >
            <Gamepad2 className="h-4 w-4 text-[#2563EB]" />
            Game Edukatif
          </button>
          <button
            type="button"
            onClick={() => jumpToSlideType('lkpd-offline')}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#102C58] hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />
            LKPD Luring
          </button>
          <button
            type="button"
            onClick={handleDownloadOfflineHtml}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Unduh Presentasi (.html Luring)
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#102C58] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C2245] whitespace-nowrap"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-4 w-4" />
                Keluar Layar Penuh
              </>
            ) : (
              <>
                <Maximize2 className="h-4 w-4" />
                Tayangkan Layar Penuh
              </>
            )}
          </button>
        </div>
      </div>

      {/* Presenter Stage Wrapper (enters fullscreen cleanly) */}
      <div
        ref={presenterRef}
        className={`space-y-4 ${
          isFullscreen ? 'min-h-screen overflow-y-auto bg-[#F8FAFC] p-5 sm:p-8' : ''
        }`}
      >
        {/* Compact Presenter Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="pres-theme-select" className="text-xs font-semibold text-slate-600">
              Tema:
            </label>
            <select
              id="pres-theme-select"
              value={themeId}
              onChange={(e) => setThemeId(e.target.value as PresentationThemeId)}
              className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#102C58]"
            >
              <option value="navy-editorial">Navy Editorial</option>
              <option value="bright-pid">Biru Cerah PID</option>
              <option value="high-contrast">Kontras Tinggi Inklusif</option>
            </select>

            <button
              type="button"
              onClick={() => setAnnotateMode((v) => !v)}
              aria-pressed={annotateMode}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                annotateMode
                  ? 'border-red-500 bg-red-50 text-red-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              {annotateMode ? 'Pena Aktif' : 'Coretan Pena'}
            </button>

            {overlayStrokes.length > 0 && (
              <button
                type="button"
                onClick={() => setOverlayStrokes([])}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus Coretan
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowRandBox((v) => !v)}
              aria-expanded={showRandBox}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                showRandBox
                  ? 'border-[#102C58] bg-[#102C58] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Dices className="h-3.5 w-3.5" />
              {pickedStudent !== null ? `Absen #${pickedStudent}` : 'Acak Absen'}
            </button>

            {/* Inline Mini Timer */}
            <div className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              <Clock className="h-3.5 w-3.5 text-[#102C58]" />
              <span className="font-mono text-xs font-bold text-[#102C58] tabular-nums">
                {formatTimer(timerSec)}
              </span>
              <button
                type="button"
                aria-label={timerRunning ? 'Jeda timer presentasi' : 'Mulai timer presentasi'}
                onClick={() => setTimerRunning((r) => !r)}
                className="rounded bg-[#2563EB] p-1 text-white hover:bg-[#1D4ED8]"
              >
                {timerRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              </button>
              <button
                type="button"
                aria-label="Reset timer presentasi"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSec(deck.classroom.timerDefaultMinutes * 60);
                }}
                className="rounded border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTeacherNotes((v) => !v)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {showTeacherNotes ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showTeacherNotes ? 'Sembunyikan Catatan' : 'Catatan Guru'}
            </button>
            {!isFullscreen && (
              <>
                <button
                  type="button"
                  onClick={onOpenMediaStudio}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#102C58] hover:bg-slate-50"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#2563EB]" />
                  Ubah LK 1
                </button>
                <button
                  type="button"
                  onClick={onOpenClassroom}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#102C58] hover:bg-slate-50"
                >
                  <Presentation className="h-3.5 w-3.5 text-[#2563EB]" />
                  Ubah PID
                </button>
              </>
            )}
          </div>
        </div>

        {/* Inline Student Randomizer Bar */}
        {showRandBox && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#102C58]">
              <span className="font-bold">Pengacak Nomor Absen Kelas:</span>
              <label htmlFor="pres-rand-max" className="inline-flex items-center gap-1.5">
                Jumlah murid:
                <input
                  id="pres-rand-max"
                  type="number"
                  min={2}
                  max={60}
                  value={randMax}
                  onChange={(e) => setRandMax(Math.max(2, Math.min(60, Number(e.target.value) || 28)))}
                  className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-center font-mono font-bold"
                />
              </label>
              {pickedStudent !== null && (
                <span className="rounded-lg bg-[#102C58] px-3 py-1 font-mono text-sm font-extrabold text-[#F5B82E] tabular-nums">
                  Giliran Nomor #{pickedStudent}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                const chosen = Math.floor(Math.random() * randMax) + 1;
                setPickedStudent(chosen);
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#F5B82E] px-4 py-1.5 text-xs font-bold text-[#102C58] hover:bg-[#E0A21A]"
            >
              <Dices className="h-4 w-4" />
              Acak Giliran Sekarang
            </button>
          </div>
        )}

        {/* Main 16:9 Interactive Presentation Stage */}
        <section
          data-testid="presentation-stage"
          aria-live="polite"
          className={`relative overflow-hidden rounded-2xl border shadow-sm transition-colors ${
            currentSlide.type === 'cover'
              ? 'border-[#102C58] bg-gradient-to-br from-[#102C58] via-[#153973] to-[#102C58] text-white'
              : stageThemeClass
          } ${isFullscreen ? 'min-h-[68vh] p-7 sm:p-10' : 'min-h-[520px] p-6 sm:p-9'} flex flex-col justify-between gap-6`}
        >
          {/* Optional Live Pen Annotation Overlay Canvas */}
          {(annotateMode || overlayStrokes.length > 0) && (
            <canvas
              ref={overlayCanvasRef}
              width={1160}
              height={640}
              data-testid="presentation-annotation-canvas"
              onPointerDown={(e) => {
                if (!annotateMode) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                isDrawingOverlayRef.current = true;
                activeOverlayStrokeRef.current = { points: [getOverlayPoint(e)] };
                redrawOverlay(overlayStrokes, activeOverlayStrokeRef.current);
              }}
              onPointerMove={(e) => {
                if (!annotateMode || !isDrawingOverlayRef.current || !activeOverlayStrokeRef.current) return;
                activeOverlayStrokeRef.current.points.push(getOverlayPoint(e));
                redrawOverlay(overlayStrokes, activeOverlayStrokeRef.current);
              }}
              onPointerUp={() => {
                if (!isDrawingOverlayRef.current || !activeOverlayStrokeRef.current) return;
                const finished = activeOverlayStrokeRef.current;
                isDrawingOverlayRef.current = false;
                activeOverlayStrokeRef.current = null;
                setOverlayStrokes((prev) => [...prev, finished]);
              }}
              className={`absolute inset-0 z-20 h-full w-full touch-none ${
                annotateMode ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'
              }`}
            />
          )}

          {/* SLIDE TYPE 1: COVER */}
          {currentSlide.type === 'cover' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-lg bg-white/15 px-3 py-1 text-xs font-bold tracking-wide text-[#F5B82E]">
                  {currentSlide.badge}
                </span>
                <span className="text-xs font-semibold text-blue-100">
                  Komdigi × INOVASI · Kabupaten Lombok Barat
                </span>
              </div>

              <div className="my-auto max-w-3xl space-y-4">
                <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
                  {currentSlide.title}
                </h2>
                <p className="text-base leading-relaxed text-blue-100 sm:text-xl">
                  {currentSlide.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-white/15 pt-5">
                <div className="text-xs sm:text-sm">
                  <p className="font-bold text-white">{deck.teacherName}</p>
                  <p className="text-blue-200">{deck.schoolName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSlideIndex(Math.min(visibleSlides.length - 1, 1))}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#F5B82E] px-6 py-2.5 text-sm font-extrabold text-[#102C58] hover:bg-[#E0A21A]"
                >
                  Mulai Presentasi Kelas
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </>
          )}

          {/* SLIDE TYPE 2: OBJECTIVES & PEMANTIK */}
          {currentSlide.type === 'objectives' && (
            <>
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  {currentSlide.badge}
                </p>
                <h2 className="text-2xl font-extrabold text-[#102C58] sm:text-3xl">
                  {currentSlide.title}
                </h2>
              </div>

              <div className="grid gap-5 md:grid-cols-2 my-auto">
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-6 space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#2563EB]">
                    Tujuan Pembelajaran ({deck.schoolLevel} Kelas {deck.grade})
                  </p>
                  <p className="text-base font-semibold leading-relaxed text-[#102C58] sm:text-lg">
                    {deck.learningObjective}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-amber-800">
                      Pertanyaan Pemantik Diskusi
                    </p>
                    <button
                      type="button"
                      onClick={() => setRevealPemantik((v) => !v)}
                      className="rounded-md border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-50"
                    >
                      {revealPemantik ? 'Sembunyikan' : 'Tampilkan'}
                    </button>
                  </div>
                  {revealPemantik ? (
                    <p className="text-base font-semibold leading-relaxed text-[#102C58] sm:text-lg">
                      {currentSlide.subtitle}
                    </p>
                  ) : (
                    <p className="text-sm italic text-amber-900/75">
                      Klik &ldquo;Tampilkan&rdquo; saat siap memunculkan pertanyaan pemantik di depan kelas.
                    </p>
                  )}
                  {deck.studentDifficulties && (
                    <p className="border-t border-amber-200/80 pt-2.5 text-xs text-slate-700">
                      <strong>Fokus Penguatan:</strong> {deck.studentDifficulties}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>Topik: {deck.subjectTopic}</span>
                <span>Media: {deck.mediaType}</span>
              </div>
            </>
          )}

          {/* SLIDE TYPE 3: LESSON STEPS (LK 1 TEMPLATE BLOCKS) */}
          {currentSlide.type === 'lesson-steps' && (
            <>
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  {currentSlide.badge}
                </p>
                <h2 className="text-2xl font-extrabold text-[#102C58] sm:text-3xl">
                  {currentSlide.title}
                </h2>
                <p className="text-sm text-slate-600">
                  Ketuk setiap tahapan untuk menandai langkah yang sudah diselesaikan bersama murid.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-3 my-auto">
                {lessonSteps.map((step, idx) => {
                  const done = completedStepIds.includes(step.id);
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() =>
                        setCompletedStepIds((prev) =>
                          prev.includes(step.id)
                            ? prev.filter((id) => id !== step.id)
                            : [...prev, step.id]
                        )
                      }
                      className={`flex flex-col justify-between rounded-xl border-2 p-5 text-left transition-colors ${
                        done
                          ? 'border-[#16A34A] bg-green-50/70'
                          : 'border-slate-200 bg-slate-50/60 hover:border-[#2563EB]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#2563EB]">
                            {step.section || `Tahap ${idx + 1}`}
                          </span>
                          {done && <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />}
                        </div>
                        <h3 className="text-base font-extrabold text-[#102C58]">
                          {step.heading || `Aktivitas ${idx + 1}`}
                        </h3>
                        <p className="text-sm leading-relaxed text-slate-700">
                          {step.body || deck.learningObjective}
                        </p>
                      </div>
                      <p className="mt-4 text-xs font-semibold text-slate-500">
                        {done ? '✓ Tahap selesai dijalankan' : 'Ketuk untuk tandai selesai'}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="text-xs text-slate-600">
                <strong>Progres Alur Kelas:</strong> {completedStepIds.length} dari {lessonSteps.length} tahap ditandai selesai.
              </div>
            </>
          )}

          {/* SLIDE TYPE 4: VISUAL LAB (FRACTIONS / COUNTING / SHAPES) */}
          {currentSlide.type === 'visual-lab' && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                    {currentSlide.badge}
                  </p>
                  <h2 className="mt-1 text-2xl font-extrabold text-[#102C58] sm:text-3xl">
                    {currentSlide.title}
                  </h2>
                </div>
                <div className="flex gap-1.5 rounded-lg border border-slate-200 bg-slate-100 p-1">
                  {[
                    { id: 'fractions', label: 'Pecahan' },
                    { id: 'counting', label: 'Berhitung' },
                    { id: 'shapes', label: 'Bangun Datar' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setLabMode(tab.id as typeof labMode)}
                      className={`min-h-8 rounded-md px-3 py-1 text-xs font-semibold ${
                        labMode === tab.id
                          ? 'bg-white text-[#102C58] shadow-sm'
                          : 'text-slate-600 hover:text-[#102C58]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {labMode === 'fractions' && (
                <div className="space-y-4 my-auto">
                  <p className="text-sm text-slate-600">{deck.classroom.fractionPreset.storyContext}</p>
                  <div className="grid gap-5 md:grid-cols-11 md:items-center">
                    <div className="md:col-span-5 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#102C58]">Pecahan A</span>
                        <span className="font-mono text-2xl font-extrabold text-[#2563EB] tabular-nums">
                          {numA}/{denA} ({Math.round(valA * 100)}%)
                        </span>
                      </div>
                      <div
                        className="grid w-full overflow-hidden rounded-lg border-2 border-[#102C58]"
                        style={{ gridTemplateColumns: `repeat(${denA}, minmax(0, 1fr))` }}
                      >
                        {Array.from({ length: denA }, (_, i) => (
                          <div
                            key={i}
                            className={`h-10 border-r last:border-r-0 border-[#102C58] ${
                              i < numA ? 'bg-[#2563EB]' : 'bg-white'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <label className="font-semibold text-slate-700">
                          Pembilang: {numA}
                          <input
                            type="range"
                            min={0}
                            max={denA}
                            value={numA}
                            onChange={(e) => setNumA(Number(e.target.value))}
                            className="mt-1 w-full accent-[#2563EB]"
                          />
                        </label>
                        <label className="font-semibold text-slate-700">
                          Penyebut: {denA}
                          <input
                            type="range"
                            min={1}
                            max={12}
                            value={denA}
                            onChange={(e) => {
                              const next = Number(e.target.value);
                              setDenA(next);
                              if (numA > next) setNumA(next);
                            }}
                            className="mt-1 w-full accent-[#102C58]"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="md:col-span-1 flex flex-col items-center justify-center">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#102C58] text-3xl font-extrabold text-[#F5B82E]">
                        {fracRelation}
                      </div>
                    </div>

                    <div className="md:col-span-5 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#102C58]">Pecahan B</span>
                        <span className="font-mono text-2xl font-extrabold text-[#D97706] tabular-nums">
                          {numB}/{denB} ({Math.round(valB * 100)}%)
                        </span>
                      </div>
                      <div
                        className="grid w-full overflow-hidden rounded-lg border-2 border-[#102C58]"
                        style={{ gridTemplateColumns: `repeat(${denB}, minmax(0, 1fr))` }}
                      >
                        {Array.from({ length: denB }, (_, i) => (
                          <div
                            key={i}
                            className={`h-10 border-r last:border-r-0 border-[#102C58] ${
                              i < numB ? 'bg-[#F5B82E]' : 'bg-white'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <label className="font-semibold text-slate-700">
                          Pembilang: {numB}
                          <input
                            type="range"
                            min={0}
                            max={denB}
                            value={numB}
                            onChange={(e) => setNumB(Number(e.target.value))}
                            className="mt-1 w-full accent-[#D97706]"
                          />
                        </label>
                        <label className="font-semibold text-slate-700">
                          Penyebut: {denB}
                          <input
                            type="range"
                            min={1}
                            max={12}
                            value={denB}
                            onChange={(e) => {
                              const next = Number(e.target.value);
                              setDenB(next);
                              if (numB > next) setNumB(next);
                            }}
                            className="mt-1 w-full accent-[#102C58]"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {labMode === 'counting' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 text-center space-y-4 my-auto">
                  <p className="text-sm text-slate-600">{deck.classroom.countingPreset.storyContext}</p>
                  <div className="flex flex-wrap items-center justify-center gap-5">
                    <div className="flex max-w-[200px] flex-wrap justify-center gap-1.5">
                      {Array.from({ length: countA }, (_, i) => (
                        <span key={i} className="h-6 w-6 rounded bg-[#2563EB]" />
                      ))}
                    </div>
                    <span className="text-3xl font-extrabold text-[#102C58]">{countOp}</span>
                    <div className="flex max-w-[200px] flex-wrap justify-center gap-1.5">
                      {Array.from({ length: countB }, (_, i) => (
                        <span key={i} className="h-6 w-6 rounded bg-[#F5B82E]" />
                      ))}
                    </div>
                  </div>
                  <p className="font-mono text-3xl font-extrabold text-[#102C58] tabular-nums">
                    {countA} {countOp} {countB} = ?
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!countAnswer.trim()) return;
                      setCountResult(Number(countAnswer) === expectedCount ? 'correct' : 'wrong');
                    }}
                    className="mx-auto flex max-w-xs gap-2"
                  >
                    <input
                      type="number"
                      aria-label="Jawaban berhitung presentasi"
                      value={countAnswer}
                      onChange={(e) => {
                        setCountAnswer(e.target.value);
                        setCountResult('idle');
                      }}
                      placeholder="Jawaban..."
                      className="min-h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-center font-mono text-lg font-bold"
                    />
                    <button
                      type="submit"
                      className="min-h-10 rounded-lg bg-[#2563EB] px-4 text-xs font-bold text-white hover:bg-[#1D4ED8]"
                    >
                      Periksa
                    </button>
                  </form>
                  {countResult === 'correct' && (
                    <p className="text-sm font-bold text-[#16A34A]">Hebat! Jawaban {expectedCount} benar.</p>
                  )}
                  {countResult === 'wrong' && (
                    <p className="text-sm font-semibold text-amber-700">Coba hitung kembali balok warna di atas.</p>
                  )}
                </div>
              )}

              {labMode === 'shapes' && (
                <div className="grid gap-5 md:grid-cols-2 md:items-center my-auto">
                  <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-6">
                    <div className="flex flex-wrap justify-center gap-1.5 mb-4">
                      {GEOMETRY_SHAPES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setShapeId(s.id)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                            shapeId === s.id
                              ? 'border-[#102C58] bg-[#102C58] text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                    <svg viewBox="0 0 240 240" className="h-44 w-44" aria-label={selectedShape.name}>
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
                  </div>
                  <div className="space-y-3">
                    <h3 className="text-xl font-bold text-[#102C58]">{selectedShape.name}</h3>
                    <p className="text-sm text-slate-700">{selectedShape.description}</p>
                    <p className="text-xs font-mono text-[#2563EB]">
                      Luas: {selectedShape.formulaArea} · Keliling: {selectedShape.formulaPerimeter}
                    </p>
                    <p className="text-sm text-slate-700">
                      <strong>Contoh nyata:</strong> {selectedShape.realWorld}
                    </p>
                  </div>
                </div>
              )}

              <div className="text-xs text-slate-500">
                Geser atau sentuh langsung di layar PID bersama murid.
              </div>
            </>
          )}

          {/* SLIDE TYPE 5: INTERACTIVE FLASHCARDS */}
          {currentSlide.type === 'flashcards' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                    {currentSlide.badge}
                  </p>
                  <h2 className="mt-1 text-2xl font-extrabold text-[#102C58] sm:text-3xl">
                    {currentSlide.title}
                  </h2>
                </div>
                <span className="text-xs font-bold text-slate-600 tabular-nums">
                  Kartu {safeCardIdx + 1} / {cards.length} · {currentCard?.category}
                </span>
              </div>

              <button
                type="button"
                data-testid="presentation-flashcard-btn"
                onClick={() => setCardFlipped((f) => !f)}
                className={`my-auto flex min-h-[260px] w-full flex-col items-center justify-center rounded-2xl border-2 p-8 text-center transition-colors ${
                  cardFlipped
                    ? 'border-[#2563EB] bg-blue-50/80 text-[#102C58]'
                    : 'border-[#102C58] bg-[#102C58] text-white'
                }`}
              >
                <span
                  className={`text-xs font-bold uppercase tracking-wider ${
                    cardFlipped ? 'text-[#2563EB]' : 'text-[#F5B82E]'
                  }`}
                >
                  {cardFlipped ? 'Sisi Jawaban · Ketuk untuk kembali' : 'Sisi Konsep · Ketuk untuk membalik'}
                </span>
                <p className="mt-4 max-w-2xl text-xl font-extrabold leading-snug sm:text-3xl">
                  {cardFlipped ? currentCard?.back : currentCard?.front}
                </p>
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCardIdx((i) => (i - 1 + cards.length) % cards.length);
                      setCardFlipped(false);
                    }}
                    className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Kartu Sebelumnya
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCardIdx((i) => (i + 1) % cards.length);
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
                    setCardIdx(Math.floor(Math.random() * cards.length));
                    setCardFlipped(false);
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Shuffle className="h-4 w-4" />
                  Acak Kartu
                </button>
              </div>
            </>
          )}

          {/* SLIDE TYPE 6: INTERACTIVE MATCHING GAME */}
          {currentSlide.type === 'matching' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                    {currentSlide.badge}
                  </p>
                  <h2 className="mt-1 text-2xl font-extrabold text-[#102C58] sm:text-3xl">
                    {currentSlide.title}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600 tabular-nums">
                    Cocok: {matchedIds.length}/{deck.classroom.matchingPairs.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMatchedIds([]);
                      setSelectedLeft(null);
                      setMatchError(null);
                      setRightPairs((prev) => [...prev].reverse());
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Ulangi
                  </button>
                </div>
              </div>

              {matchError && <p className="text-sm font-semibold text-amber-700">{matchError}</p>}
              {matchedIds.length === deck.classroom.matchingPairs.length &&
                deck.classroom.matchingPairs.length > 0 && (
                  <p className="text-sm font-bold text-[#16A34A]">
                    Hebat! Seluruh pasangan konsep berhasil dicocokkan bersama kelas.
                  </p>
                )}

              <div className="grid gap-4 md:grid-cols-2 my-auto">
                <div className="space-y-2">
                  {deck.classroom.matchingPairs.map((pair) => {
                    const matched = matchedIds.includes(pair.id);
                    const selected = selectedLeft === pair.id;
                    return (
                      <button
                        key={pair.id}
                        type="button"
                        disabled={matched}
                        onClick={() => {
                          setSelectedLeft(pair.id);
                          setMatchError(null);
                        }}
                        className={`min-h-11 w-full rounded-xl border px-4 py-2.5 text-left text-sm font-bold transition-colors ${
                          matched
                            ? 'border-[#16A34A] bg-green-50 text-[#16A34A]'
                            : selected
                            ? 'border-[#2563EB] bg-[#2563EB] text-white'
                            : 'border-slate-300 bg-white text-[#102C58] hover:border-[#2563EB]'
                        }`}
                      >
                        {matched ? `✓ ${pair.left}` : pair.left}
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  {rightPairs.map((pair) => {
                    const matched = matchedIds.includes(pair.id);
                    return (
                      <button
                        key={pair.id}
                        type="button"
                        disabled={matched || !selectedLeft}
                        onClick={() => {
                          if (!selectedLeft) return;
                          if (selectedLeft === pair.id) {
                            setMatchedIds((prev) => [...prev, pair.id]);
                            setSelectedLeft(null);
                            setMatchError(null);
                          } else {
                            setMatchError('Belum cocok—coba diskusikan kembali makna konsep yang dipilih!');
                          }
                        }}
                        className={`min-h-11 w-full rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-colors ${
                          matched
                            ? 'border-[#16A34A] bg-green-50 text-[#16A34A]'
                            : selectedLeft
                            ? 'border-slate-300 bg-white text-slate-800 hover:border-[#2563EB]'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                        }`}
                      >
                        {pair.right}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div />
            </>
          )}

          {/* SLIDE TYPE 7: INTERACTIVE WORD BUILDER */}
          {currentSlide.type === 'wordbuilder' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                    {currentSlide.badge}
                  </p>
                  <h2 className="mt-1 text-2xl font-extrabold text-[#102C58] sm:text-3xl">
                    {currentSlide.title}
                  </h2>
                </div>
                <span className="text-xs font-bold text-slate-600 tabular-nums">
                  Kata {safeWordIdx + 1} / {words.length}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center space-y-5 my-auto">
                <p className="text-sm font-medium text-slate-700 sm:text-base">
                  Petunjuk: <strong>{currentWord.hint}</strong>
                </p>

                <div className="flex flex-wrap justify-center gap-2">
                  {currentWord.word.split('').map((_, idx) => (
                    <div
                      key={idx}
                      className="flex h-12 w-12 items-center justify-center rounded-lg border-2 border-[#102C58] bg-white font-mono text-xl font-extrabold text-[#102C58]"
                    >
                      {builtWord[idx] ?? ''}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap justify-center gap-2">
                  {scrambledWord.map((letter, idx) => {
                    const used = pickedTiles.includes(idx);
                    return (
                      <button
                        key={`${safeWordIdx}-${idx}`}
                        type="button"
                        disabled={used}
                        onClick={() => setPickedTiles((prev) => [...prev, idx])}
                        className={`h-12 w-12 rounded-xl border text-lg font-extrabold ${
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

                {builtWord.length === currentWord.word.length && (
                  <p
                    className={`text-sm font-bold ${
                      builtWord === currentWord.word ? 'text-[#16A34A]' : 'text-amber-700'
                    }`}
                  >
                    {builtWord === currentWord.word
                      ? `Tepat sekali! Kata kuncinya adalah ${currentWord.word}.`
                      : 'Susunan huruf belum pas. Ketuk Ulangi untuk mencoba lagi.'}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  disabled={pickedTiles.length === 0}
                  onClick={() => setPickedTiles((prev) => prev.slice(0, -1))}
                  className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"
                >
                  Hapus 1 Huruf
                </button>
                <button
                  type="button"
                  onClick={() => setPickedTiles([])}
                  className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Ulangi Kata Ini
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWordIdx((i) => (i + 1) % words.length);
                    setPickedTiles([]);
                  }}
                  className="min-h-10 rounded-lg bg-[#102C58] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C2245]"
                >
                  Kata Berikutnya
                </button>
              </div>
            </>
          )}

          {/* SLIDE TYPE 8: INTERACTIVE QUIZ */}
          {currentSlide.type === 'quiz' && currentQuiz && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                    {currentSlide.badge}
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold text-[#102C58] sm:text-2xl">
                    {quizDone ? 'Hasil Kuis Interaktif Kelas' : `Soal ${safeQuizIdx + 1} dari ${questions.length}`}
                  </h2>
                </div>
                <span className="rounded-lg bg-blue-50 px-3 py-1 text-xs font-extrabold text-[#102C58] tabular-nums">
                  Skor: {quizScore} / {questions.length}
                </span>
              </div>

              {quizDone ? (
                <div className="my-auto rounded-xl border border-slate-200 bg-slate-50 p-8 text-center space-y-4">
                  <p className="text-3xl font-extrabold text-[#102C58] tabular-nums">
                    {quizScore} / {questions.length} Jawaban Benar
                  </p>
                  <p className="mx-auto max-w-lg text-sm text-slate-600">
                    Terima kasih atas partisipasi aktif seluruh murid! Mari lanjut ke slide refleksi untuk menyimpulkan pembelajaran hari ini.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizIdx(0);
                      setQuizSelected(null);
                      setQuizScore(0);
                      setQuizDone(false);
                    }}
                    className="min-h-10 rounded-lg bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                  >
                    Ulangi Kuis dari Awal
                  </button>
                </div>
              ) : (
                <div className="my-auto space-y-4">
                  <h3 className="text-lg font-bold leading-snug text-[#102C58] sm:text-xl">
                    {currentQuiz.question}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {currentQuiz.options.map((opt, idx) => {
                      const answered = quizSelected !== null;
                      const isCorrect = idx === currentQuiz.correctIndex;
                      const isChosen = idx === quizSelected;
                      let cls = 'border-slate-300 bg-white text-slate-800 hover:border-[#2563EB]';
                      if (answered) {
                        if (isCorrect) cls = 'border-[#16A34A] bg-green-50 text-[#16A34A] font-bold';
                        else if (isChosen) cls = 'border-red-400 bg-red-50 text-red-700';
                        else cls = 'border-slate-200 bg-slate-50 text-slate-500';
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={answered}
                          onClick={() => {
                            setQuizSelected(idx);
                            if (idx === currentQuiz.correctIndex) {
                              setQuizScore((s) => s + 1);
                            }
                          }}
                          className={`min-h-12 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${cls}`}
                        >
                          {String.fromCharCode(65 + idx)}. {opt}
                        </button>
                      );
                    })}
                  </div>

                  {quizSelected !== null && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                      <p
                        className={`text-sm font-bold ${
                          quizSelected === currentQuiz.correctIndex
                            ? 'text-[#16A34A]'
                            : 'text-amber-700'
                        }`}
                      >
                        {quizSelected === currentQuiz.correctIndex
                          ? 'Tepat sekali!'
                          : 'Belum tepat—mari simak pembahasannya:'}
                      </p>
                      <p className="text-sm text-slate-700">{currentQuiz.explanation}</p>
                      <button
                        type="button"
                        onClick={() => {
                          if (safeQuizIdx + 1 < questions.length) {
                            setQuizIdx((i) => i + 1);
                            setQuizSelected(null);
                          } else {
                            setQuizDone(true);
                          }
                        }}
                        className="min-h-9 rounded-lg bg-[#102C58] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0C2245]"
                      >
                        {safeQuizIdx + 1 < questions.length ? 'Soal Berikutnya' : 'Lihat Hasil Kuis'}
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div />
            </>
          )}

          {/* SLIDE TYPE 9: EDUCATIONAL GAME (PETUALANGAN TANGGA PINTAR & KARTU MEMORI) */}
          {currentSlide.type === 'edu-game' && (
            <EduGameSlide key={deckKey} deck={deck} slide={currentSlide} />
          )}

          {/* SLIDE TYPE 10: OFFLINE STUDENT LKPD (PDF / WORD / HTML) */}
          {currentSlide.type === 'lkpd-offline' && (
            <OfflineLkpdSlide key={deckKey} deck={deck} slide={currentSlide} onNotify={onNotify} />
          )}

          {/* SLIDE TYPE 11: EMBEDDED MINI APP FROM LK 1 */}
          {currentSlide.type === 'miniapp' && deck.miniAppHtml && (
            <>
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  {currentSlide.badge}
                </p>
                <h2 className="text-xl font-extrabold text-[#102C58] sm:text-2xl">
                  {currentSlide.title}
                </h2>
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
                <iframe
                  title="Mini App Interaktif dalam Presentasi"
                  sandbox="allow-scripts"
                  srcDoc={deck.miniAppHtml}
                  className={`w-full border-0 ${isFullscreen ? 'h-[58vh]' : 'h-[400px]'}`}
                />
              </div>
            </>
          )}

          {/* SLIDE TYPE 10: CLOSING & ANONYMOUS CLASS CHECK */}
          {currentSlide.type === 'closing' && (
            <>
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  {currentSlide.badge}
                </p>
                <h2 className="text-2xl font-extrabold text-[#102C58] sm:text-3xl">
                  {currentSlide.title}
                </h2>
                <p className="text-sm text-slate-600">
                  Ajak murid mengangkat tangan secara nyaman lalu ketuk tombol di bawah untuk menghitung pemahaman kelas (tanpa mencatat nama pribadi murid).
                </p>
              </div>

              <div className="space-y-4 my-auto">
                <div className="grid gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setClassCheck((c) => ({ ...c, paham: c.paham + 1 }))}
                    className="rounded-xl border-2 border-[#16A34A] bg-green-50/70 p-4 text-left hover:bg-green-100/70"
                  >
                    <p className="text-xs font-bold text-[#16A34A]">Sudah Paham</p>
                    <p className="mt-1 font-mono text-3xl font-extrabold text-[#102C58] tabular-nums">
                      {classCheck.paham}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-600">Ketuk untuk +1 suara kelas</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setClassCheck((c) => ({ ...c, latihan: c.latihan + 1 }))}
                    className="rounded-xl border-2 border-[#F5B82E] bg-amber-50/70 p-4 text-left hover:bg-amber-100/70"
                  >
                    <p className="text-xs font-bold text-amber-800">Perlu Latihan Lagi</p>
                    <p className="mt-1 font-mono text-3xl font-extrabold text-[#102C58] tabular-nums">
                      {classCheck.latihan}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-600">Ketuk untuk +1 suara kelas</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setClassCheck((c) => ({ ...c, bantuan: c.bantuan + 1 }))}
                    className="rounded-xl border-2 border-[#2563EB] bg-blue-50/70 p-4 text-left hover:bg-blue-100/70"
                  >
                    <p className="text-xs font-bold text-[#2563EB]">Butuh Pendampingan</p>
                    <p className="mt-1 font-mono text-3xl font-extrabold text-[#102C58] tabular-nums">
                      {classCheck.bantuan}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-600">Ketuk untuk +1 suara kelas</p>
                  </button>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-bold text-[#102C58]">Alternatif Pembelajaran Luring</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">
                      {deck.offlineAlternative || 'Kartu kertas dan alat peraga konkret di sekitar kelas.'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-bold text-[#102C58]">Inklusif, PELITA LOBAR & BSAN</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">
                      {[deck.inclusiveAdaptation, deck.pelitaLobarLink, deck.bsanLink]
                        .filter(Boolean)
                        .join(' · ') || 'Pembelajaran aman, ramah anak, dan setara untuk semua murid.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="tabular-nums">Total respons kelas: {totalCheckVotes}</span>
                {totalCheckVotes > 0 && (
                  <button
                    type="button"
                    onClick={() => setClassCheck({ paham: 0, latihan: 0, bantuan: 0 })}
                    className="font-semibold text-[#2563EB] hover:underline"
                  >
                    Reset Hitungan
                  </button>
                )}
              </div>
            </>
          )}
        </section>

        {/* Bottom Slide Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <button
            type="button"
            disabled={safeSlideIndex === 0}
            onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#102C58] hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Slide Sebelumnya
          </button>

          <div className="flex flex-col items-center gap-1.5 flex-1 max-w-md px-2">
            <span className="text-xs font-bold text-[#102C58] tabular-nums">
              Slide {safeSlideIndex + 1} dari {visibleSlides.length} · {currentSlide.badge}
            </span>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#2563EB] transition-all"
                style={{ width: `${((safeSlideIndex + 1) / visibleSlides.length) * 100}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={safeSlideIndex >= visibleSlides.length - 1}
            onClick={() => setSlideIndex((i) => Math.min(visibleSlides.length - 1, i + 1))}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#102C58] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C2245] disabled:opacity-40"
          >
            Slide Berikutnya
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Speaker / Teacher Notes Panel */}
        {showTeacherNotes && (
          <aside className="rounded-xl border border-amber-200 bg-amber-50/50 px-5 py-3.5 text-xs text-slate-700">
            <p className="font-bold text-[#102C58]">Catatan Guru (Slide {safeSlideIndex + 1}):</p>
            <p className="mt-1 leading-relaxed">{currentSlide.teacherNote}</p>
          </aside>
        )}
      </div>

      {/* Slide Filmstrip & Active Slide Toggle List */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#102C58]">
              Daftar Slide Presentasi ({visibleSlides.length} aktif dari {deck.slides.length} slide)
            </h2>
            <p className="text-xs text-slate-600">
              Ketuk kartu slide untuk melompat langsung, atau centang/hapus centang slide sebelum menayangkan maupun mengunduh berkas HTML luring.
            </p>
          </div>
          <span className="text-xs text-slate-500">Gunakan tombol panah ← / → pada papan ketik</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {deck.slides.map((slide, idx) => {
            const included = !disabledSlideIds.includes(slide.id);
            const visiblePos = visibleSlides.findIndex((s) => s.id === slide.id);
            const isCurrent = visiblePos === safeSlideIndex;
            return (
              <div
                key={slide.id}
                className={`flex flex-col justify-between rounded-xl border p-3 transition-colors ${
                  isCurrent
                    ? 'border-[#2563EB] bg-blue-50/60 ring-1 ring-[#2563EB]'
                    : included
                    ? 'border-slate-200 bg-white hover:border-slate-300'
                    : 'border-dashed border-slate-200 bg-slate-50 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-slate-500 tabular-nums">
                    #{idx + 1}
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={included}
                      onChange={() => toggleSlideIncluded(slide.id)}
                      aria-label={`Sertakan slide ${slide.title}`}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#2563EB]"
                    />
                    Aktif
                  </label>
                </div>

                <button
                  type="button"
                  disabled={!included}
                  onClick={() => {
                    if (visiblePos >= 0) setSlideIndex(visiblePos);
                  }}
                  className="mt-2 text-left disabled:cursor-not-allowed"
                >
                  <p className="truncate text-[11px] font-semibold text-[#2563EB]">{slide.badge}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs font-bold text-[#102C58]">
                    {slide.title}
                  </p>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
