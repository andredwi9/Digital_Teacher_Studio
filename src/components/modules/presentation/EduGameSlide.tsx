import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Dices,
  Gamepad2,
  Grid2X2,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import type { PresentationDeck, PresentationSlide } from '../../../types/studio';
import { buildEduGameChallenges, buildMemoryGameCards } from '../../../utils/lkpdBuilder';

interface EduGameSlideProps {
  deck: PresentationDeck;
  slide: PresentationSlide;
}

const TOTAL_TILES = 8; // 0 = Start, 1..6 = Pos 1..6, 7 = Finish

export const EduGameSlide: React.FC<EduGameSlideProps> = ({ deck, slide }) => {
  const [gameMode, setGameMode] = useState<'board' | 'memory'>('board');

  // Board Quest State
  const challenges = useMemo(() => buildEduGameChallenges(deck), [deck]);
  const [teamCount, setTeamCount] = useState<1 | 2>(2);
  const [currentTurn, setCurrentTurn] = useState<0 | 1>(0);
  const [positions, setPositions] = useState<[number, number]>([0, 0]);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [streaks, setStreaks] = useState<[number, number]>([0, 0]);
  const [pendingRoll, setPendingRoll] = useState<number | null>(null);
  const [activeChallengeIdx, setActiveChallengeIdx] = useState<number | null>(null);
  const [usedChallengeCount, setUsedChallengeCount] = useState(0);
  const [boardFeedback, setBoardFeedback] = useState<{
    tone: 'success' | 'guide';
    message: string;
  } | null>(null);

  // Memory Match State
  const [memorySeed, setMemorySeed] = useState(3);
  const memoryCards = useMemo(
    () => buildMemoryGameCards(deck, memorySeed),
    [deck, memorySeed]
  );
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [memoryMoves, setMemoryMoves] = useState(0);
  const [memoryFeedback, setMemoryFeedback] = useState<string | null>(null);

  const winnerIndex =
    positions[0] >= TOTAL_TILES - 1
      ? 0
      : teamCount === 2 && positions[1] >= TOTAL_TILES - 1
      ? 1
      : null;

  const activeChallenge =
    activeChallengeIdx !== null
      ? challenges[activeChallengeIdx % challenges.length]
      : null;

  const handleRollDice = () => {
    if (winnerIndex !== null || activeChallenge) return;
    const steps = Math.floor(Math.random() * 3) + 1; // 1–3 steps
    setPendingRoll(steps);
    setActiveChallengeIdx(usedChallengeCount % challenges.length);
    setUsedChallengeCount((c) => c + 1);
    setBoardFeedback(null);
  };

  const handleAnswerChallenge = (optionIdx: number) => {
    if (!activeChallenge || pendingRoll === null) return;
    const teamLabel = teamCount === 1 ? 'Kelas Kita' : currentTurn === 0 ? 'Tim A' : 'Tim B';
    const isCorrect = optionIdx === activeChallenge.correctIndex;

    if (isCorrect) {
      const nextPos: [number, number] = [...positions];
      const nextScores: [number, number] = [...scores];
      const nextStreaks: [number, number] = [...streaks];
      nextPos[currentTurn] = Math.min(TOTAL_TILES - 1, nextPos[currentTurn] + pendingRoll);
      nextScores[currentTurn] += 10;
      nextStreaks[currentTurn] += 1;

      setPositions(nextPos);
      setScores(nextScores);
      setStreaks(nextStreaks);
      setBoardFeedback({
        tone: 'success',
        message:
          nextPos[currentTurn] >= TOTAL_TILES - 1
            ? `Luar biasa! ${teamLabel} berhasil mencapai Bintang Kelas (+10 poin)!`
            : `Tepat sekali! ${teamLabel} maju +${pendingRoll} langkah ke Pos ${nextPos[currentTurn]} (+10 poin).`,
      });
    } else {
      const nextStreaks: [number, number] = [...streaks];
      nextStreaks[currentTurn] = 0;
      setStreaks(nextStreaks);
      setBoardFeedback({
        tone: 'guide',
        message: `Hampir tepat, ${teamLabel}! Posisi tetap aman. Petunjuk konsep: ${activeChallenge.hint}`,
      });
    }

    setPendingRoll(null);
    setActiveChallengeIdx(null);
    if (teamCount === 2) {
      setCurrentTurn((t) => (t === 0 ? 1 : 0));
    }
  };

  const handleResetBoard = () => {
    setPositions([0, 0]);
    setScores([0, 0]);
    setStreaks([0, 0]);
    setCurrentTurn(0);
    setPendingRoll(null);
    setActiveChallengeIdx(null);
    setBoardFeedback(null);
  };

  const handleFlipMemoryCard = (idx: number) => {
    const card = memoryCards[idx];
    if (!card) return;
    if (matchedPairIds.includes(card.pairId) || flippedIndices.includes(idx)) return;

    if (flippedIndices.length === 2) {
      setFlippedIndices([idx]);
      setMemoryFeedback(null);
      return;
    }

    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setMemoryMoves((m) => m + 1);
      const first = memoryCards[nextFlipped[0]];
      const second = memoryCards[nextFlipped[1]];
      if (first && second && first.pairId === second.pairId) {
        setMatchedPairIds((prev) => [...prev, first.pairId]);
        setFlippedIndices([]);
        setMemoryFeedback(`Pasangan cocok ditemukan! Konsep dan penjelasannya saling terhubung.`);
      } else {
        setMemoryFeedback('Belum cocok—ingat posisi kedua kartu lalu ketuk kartu lain untuk mencoba lagi.');
      }
    }
  };

  const handleResetMemory = () => {
    setMemorySeed((s) => s + 2);
    setFlippedIndices([]);
    setMatchedPairIds([]);
    setMemoryMoves(0);
    setMemoryFeedback(null);
  };

  return (
    <div className="flex flex-1 flex-col justify-between gap-4" data-testid="edu-game-slide">
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
            {slide.badge}
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-[#102C58] sm:text-2xl">
            {gameMode === 'board'
              ? 'Petualangan Tangga Pintar'
              : `Kartu Memori Pasangan (${matchedPairIds.length}/4)`}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Seluruh pertanyaan dan pasangan kartu diambil langsung dari materi <strong>{deck.mediaTitle}</strong> (siap dimainkan luring).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setGameMode('board')}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              gameMode === 'board'
                ? 'bg-[#102C58] text-white'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            Tangga Pintar
          </button>
          <button
            type="button"
            onClick={() => setGameMode('memory')}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              gameMode === 'memory'
                ? 'bg-[#102C58] text-white'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Grid2X2 className="h-3.5 w-3.5" />
            Kartu Memori
          </button>
        </div>
      </div>

      {/* MODE 1: PETUALANGAN TANGGA PINTAR */}
      {gameMode === 'board' && (
        <div className="space-y-4">
          {/* Team Mode & Score Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-bold text-[#102C58]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                {teamCount === 1 ? 'Kelas Kita' : 'Tim A'}: Pos {positions[0]} ·{' '}
                <span className="tabular-nums text-[#2563EB]">{scores[0]} poin</span>
                {streaks[0] >= 2 && (
                  <span className="text-[11px] text-amber-700">({streaks[0]}x beruntun)</span>
                )}
              </div>

              {teamCount === 2 && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs font-bold text-[#102C58]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                  Tim B: Pos {positions[1]} ·{' '}
                  <span className="tabular-nums text-amber-700">{scores[1]} poin</span>
                  {streaks[1] >= 2 && (
                    <span className="text-[11px] text-amber-700">({streaks[1]}x beruntun)</span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setTeamCount((c) => (c === 2 ? 1 : 2));
                  handleResetBoard();
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Users className="h-3.5 w-3.5" />
                {teamCount === 2 ? 'Mode 2 Tim' : 'Mode 1 Tim'}
              </button>
              <button
                type="button"
                onClick={handleResetBoard}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* 8-Tile Visual Adventure Board */}
          <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-8">
            {Array.from({ length: TOTAL_TILES }, (_, idx) => {
              const hasA = positions[0] === idx;
              const hasB = teamCount === 2 && positions[1] === idx;
              const isStart = idx === 0;
              const isFinish = idx === TOTAL_TILES - 1;
              return (
                <div
                  key={idx}
                  className={`flex min-h-[82px] flex-col items-center justify-between rounded-xl border-2 p-2 text-center transition-colors ${
                    isFinish
                      ? 'border-[#F5B82E] bg-amber-50'
                      : isStart
                      ? 'border-[#102C58] bg-slate-100'
                      : hasA || hasB
                      ? 'border-[#2563EB] bg-blue-50/70'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <span className="text-[11px] font-extrabold text-[#102C58]">
                    {isStart ? 'MULAI' : isFinish ? 'FINISH' : `POS ${idx}`}
                  </span>
                  {isFinish && !hasA && !hasB && (
                    <Trophy className="h-4 w-4 text-[#D97706]" />
                  )}
                  <div className="flex min-h-[26px] flex-wrap items-center justify-center gap-1">
                    {hasA && (
                      <span
                        data-testid="pawn-team-a"
                        className="rounded-md bg-[#2563EB] px-2 py-0.5 text-[11px] font-extrabold text-white shadow-sm"
                      >
                        {teamCount === 1 ? 'KELAS' : 'Tim A'}
                      </span>
                    )}
                    {hasB && (
                      <span
                        data-testid="pawn-team-b"
                        className="rounded-md bg-[#D97706] px-2 py-0.5 text-[11px] font-extrabold text-white shadow-sm"
                      >
                        Tim B
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Winner Banner OR Active Challenge Card OR Roll Dice Trigger */}
          {winnerIndex !== null ? (
            <div className="flex flex-col items-center justify-between gap-3 rounded-xl border-2 border-[#16A34A] bg-green-50 p-5 text-center sm:flex-row sm:text-left">
              <div className="flex items-center gap-3">
                <Trophy className="h-8 w-8 shrink-0 text-[#D97706]" />
                <div>
                  <p className="text-base font-extrabold text-[#102C58]">
                    Selamat!{' '}
                    {teamCount === 1
                      ? 'Seluruh Kelas'
                      : winnerIndex === 0
                      ? 'Tim A'
                      : 'Tim B'}{' '}
                    mencapai Bintang Kelas!
                  </p>
                  <p className="text-xs text-slate-700">
                    Apresiasi kerja sama semua murid hari ini. Klik Main Lagi untuk ronde baru dengan pertanyaan materi yang sama.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleResetBoard}
                className="min-h-10 shrink-0 rounded-lg bg-[#102C58] px-4 py-2 text-xs font-bold text-white hover:bg-[#0C2245]"
              >
                Main Lagi
              </button>
            </div>
          ) : activeChallenge ? (
            <div
              data-testid="edu-game-challenge-card"
              className="rounded-xl border-2 border-[#2563EB] bg-white p-4 sm:p-5 space-y-3 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB]">
                  <Sparkles className="h-3.5 w-3.5 text-[#F5B82E]" />
                  {teamCount === 1
                    ? 'Tantangan Kelas'
                    : currentTurn === 0
                    ? 'Giliran Tim A'
                    : 'Giliran Tim B'}{' '}
                  · Dadu: +{pendingRoll} Langkah · {activeChallenge.sourceLabel}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  Jawab benar untuk melangkah maju
                </span>
              </div>
              <p className="text-base font-bold text-[#102C58] leading-snug">
                {activeChallenge.prompt}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {activeChallenge.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAnswerChallenge(idx)}
                    className="min-h-11 rounded-xl border-2 border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 hover:border-[#2563EB] hover:bg-blue-50 transition-colors"
                  >
                    <span className="font-extrabold text-[#102C58]">
                      {String.fromCharCode(65 + idx)}.
                    </span>{' '}
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row">
              <div className="space-y-1 text-center sm:text-left">
                {boardFeedback ? (
                  <p
                    className={`text-sm font-bold ${
                      boardFeedback.tone === 'success' ? 'text-[#16A34A]' : 'text-amber-800'
                    }`}
                  >
                    {boardFeedback.message}
                  </p>
                ) : (
                  <p className="text-sm font-bold text-[#102C58]">
                    Siap bermain Petualangan Tangga Pintar?
                  </p>
                )}
                <p className="text-xs text-slate-600">
                  Ketuk <strong>Lempar Dadu Tantangan</strong> lalu diskusikan jawaban bersama kelompok sebelum memilih.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRollDice}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-[#F5B82E] px-5 py-2.5 text-sm font-extrabold text-[#102C58] shadow-sm hover:bg-[#E0A21A]"
              >
                <Dices className="h-4 w-4" />
                {teamCount === 1
                  ? 'Lempar Dadu Tantangan'
                  : currentTurn === 0
                  ? 'Giliran Tim A: Lempar Dadu'
                  : 'Giliran Tim B: Lempar Dadu'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* MODE 2: KARTU MEMORI PASANGAN */}
      {gameMode === 'memory' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {memoryCards.map((card, idx) => {
              const isMatched = matchedPairIds.includes(card.pairId);
              const isOpen = isMatched || flippedIndices.includes(idx);
              return (
                <button
                  key={card.cardId}
                  type="button"
                  onClick={() => handleFlipMemoryCard(idx)}
                  disabled={isMatched}
                  className={`flex min-h-[112px] flex-col items-center justify-center rounded-xl border-2 p-3 text-center transition-all ${
                    isMatched
                      ? 'border-[#16A34A] bg-green-50 text-[#166534]'
                      : isOpen
                      ? 'border-[#2563EB] bg-blue-50 text-[#102C58]'
                      : 'border-[#102C58] bg-[#102C58] text-white hover:bg-[#173B75]'
                  }`}
                >
                  {isOpen ? (
                    <>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          isMatched ? 'text-[#16A34A]' : 'text-[#2563EB]'
                        }`}
                      >
                        {isMatched
                          ? 'Cocok ✓'
                          : card.side === 'concept'
                          ? 'Konsep'
                          : 'Penjelasan'}
                      </span>
                      <span className="mt-1 line-clamp-3 text-xs font-bold leading-snug">
                        {card.text}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-xs font-extrabold text-[#F5B82E]">
                        KARTU #{idx + 1}
                      </span>
                      <span className="mt-1 text-[11px] text-slate-300">Ketuk untuk buka</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-xs">
              {matchedPairIds.length === 4 ? (
                <span className="inline-flex items-center gap-1.5 font-bold text-[#16A34A]">
                  <CheckCircle2 className="h-4 w-4" />
                  Hebat! Seluruh 4 pasangan materi berhasil ditemukan dalam {memoryMoves} langkah!
                </span>
              ) : (
                <span className="font-semibold text-slate-700">
                  {memoryFeedback ||
                    'Buka 2 kartu bergantian untuk mencocokkan konsep dan penjelasan dari materi hari ini.'}{' '}
                  <strong className="text-[#102C58] tabular-nums">({memoryMoves} langkah)</strong>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleResetMemory}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#102C58] hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Acak Ulang Kartu
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
