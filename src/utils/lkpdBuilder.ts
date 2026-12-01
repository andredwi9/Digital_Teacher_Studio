import { jsPDF } from 'jspdf';
import type {
  EduGameChallenge,
  MemoryCardItem,
  PresentationDeck,
  StudentLkpdDocument,
} from '../types/studio';
import { generateWordScrambleLetters } from './projectUtils';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function deterministicShuffle<T>(items: T[], seedOffset = 3): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = (i * 5 + seedOffset) % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function buildEduGameChallenges(deck: PresentationDeck): EduGameChallenge[] {
  const challenges: EduGameChallenge[] = [];
  const { quizQuestions, matchingPairs, flashcards } = deck.classroom;

  // 1. Pull real quiz questions first
  quizQuestions.forEach((q, idx) => {
    if (q.options.length >= 2) {
      challenges.push({
        id: `game-q-${idx + 1}`,
        sourceLabel: 'Tantangan Kuis',
        prompt: q.question,
        options: q.options,
        correctIndex: Math.min(Math.max(q.correctIndex, 0), q.options.length - 1),
        hint: q.explanation,
      });
    }
  });

  // 2. Pull challenges from matching pairs (concept -> meaning)
  if (matchingPairs.length >= 3) {
    matchingPairs.slice(0, 4).forEach((pair, idx) => {
      const distractors = matchingPairs
        .filter((other) => other.id !== pair.id)
        .slice(0, 2)
        .map((other) => other.right);
      const rawOptions = [pair.right, ...distractors];
      const ordered = deterministicShuffle(rawOptions, idx + 2);
      const correctIndex = ordered.indexOf(pair.right);
      challenges.push({
        id: `game-m-${idx + 1}`,
        sourceLabel: 'Tantangan Konsep',
        prompt: `Manakah penjelasan atau contoh yang paling tepat untuk "${pair.left}"?`,
        options: ordered,
        correctIndex: correctIndex >= 0 ? correctIndex : 0,
        hint: `${pair.left} berpasangan dengan: ${pair.right}`,
      });
    });
  }

  // 3. Pull bonus challenges from flashcards (including teacher-created cards)
  if (flashcards.length >= 3) {
    const customFirst = [
      ...flashcards.filter((c) => c.category === 'Buatan Guru'),
      ...flashcards.filter((c) => c.category !== 'Buatan Guru'),
    ];
    customFirst.slice(0, 3).forEach((card, idx) => {
      const distractors = flashcards
        .filter((other) => other.id !== card.id)
        .slice(0, 2)
        .map((other) => other.back);
      if (distractors.length < 1) return;
      const ordered = deterministicShuffle([card.back, ...distractors], idx + 5);
      const correctIndex = ordered.indexOf(card.back);
      challenges.push({
        id: `game-fc-${idx + 1}`,
        sourceLabel: card.category === 'Buatan Guru' ? 'Kartu Buatan Guru' : 'Tantangan Flashcard',
        prompt: `Apa penjelasan tepat dari kartu "${card.front}"?`,
        options: ordered,
        correctIndex: correctIndex >= 0 ? correctIndex : 0,
        hint: card.back,
      });
    });
  }

  // 4. Pull challenges from substantive LK 1 template blocks (so Editor Template Media directly fuels the game!)
  const substantiveBlocks = deck.templateBlocks.filter(
    (b) => b.heading.trim().length > 0 && b.body.trim().length > 0
  );
  if (substantiveBlocks.length >= 2) {
    substantiveBlocks.slice(0, 2).forEach((blk, idx) => {
      const otherBodies = substantiveBlocks
        .filter((other) => other.id !== blk.id)
        .map((other) => other.body.trim().slice(0, 110));
      const distractorPool = [
        ...otherBodies,
        'Melewati langkah diskusi dan langsung menutup buku tanpa refleksi',
        'Menghafal jawaban tanpa mengamati contoh konkret di kelas',
      ].slice(0, 2);
      const correctText = blk.body.trim().slice(0, 110);
      const ordered = deterministicShuffle([correctText, ...distractorPool], idx + 7);
      const correctIndex = ordered.indexOf(correctText);
      challenges.push({
        id: `game-tpl-${idx + 1}`,
        sourceLabel: `Alur LK 1 · ${blk.section || `Tahap ${idx + 1}`}`,
        prompt: `Pada tahap "${blk.heading.trim()}" untuk materi ${deck.subjectTopic}, aktivitas apa yang kita lakukan?`,
        options: ordered,
        correctIndex: correctIndex >= 0 ? correctIndex : 0,
        hint: blk.teacherNote.trim() || blk.body.trim(),
      });
    });
  }

  if (challenges.length === 0) {
    challenges.push({
      id: 'game-fallback-1',
      sourceLabel: 'Tantangan Kelas',
      prompt: `Apa tujuan belajar utama pada topik "${deck.subjectTopic}"?`,
      options: [
        deck.learningObjective,
        'Menghafal tanpa memahami contoh sehari-hari',
        'Melewati latihan tanpa berdiskusi bersama teman',
      ],
      correctIndex: 0,
      hint: deck.learningObjective,
    });
  }

  return challenges;
}

export function buildMemoryGameCards(
  deck: PresentationDeck,
  seedOffset = 3
): MemoryCardItem[] {
  const sourcePairs =
    deck.classroom.matchingPairs.length >= 4
      ? deck.classroom.matchingPairs.slice(0, 4).map((p) => ({
          pairId: p.id,
          concept: p.left,
          meaning: p.right,
        }))
      : deck.classroom.flashcards.slice(0, 4).map((f) => ({
          pairId: f.id,
          concept: f.front,
          meaning: f.back,
        }));

  const rawCards: MemoryCardItem[] = [];
  sourcePairs.forEach((p, idx) => {
    rawCards.push({
      cardId: `mem-c-${idx}`,
      pairId: p.pairId,
      side: 'concept',
      text: p.concept,
    });
    rawCards.push({
      cardId: `mem-m-${idx}`,
      pairId: p.pairId,
      side: 'meaning',
      text: p.meaning,
    });
  });

  return deterministicShuffle(rawCards, seedOffset);
}

export function buildStudentLkpdFromDeck(
  deck: PresentationDeck,
  customTeacherNote?: string
): StudentLkpdDocument {
  const { classroom } = deck;
  const combinedLk1Text = `${deck.mediaTitle} ${deck.subjectTopic} ${deck.learningObjective}`.toLowerCase();
  const mentionsFraction = /pecahan|pembilang|penyebut|\d+\s*\/\s*\d+|separuh|setengah|seperempat/.test(
    combinedLk1Text
  );
  const mentionsCountingOrShapesOnly =
    !mentionsFraction &&
    /bangun datar|segitiga|persegi|lingkaran|perkalian|penjumlahan|pengurangan|berhitung/.test(
      combinedLk1Text
    );
  const useFractionPractice =
    mentionsFraction ||
    (deck.focuses.includes('Numerasi') && !mentionsCountingOrShapesOnly && classroom.recommendedTool === 'fractions');

  const substantiveBlocks = deck.templateBlocks.filter(
    (b) => b.body.trim().length > 0 || (b.heading.trim().length > 0 && b.teacherNote.trim().length > 0)
  );

  const explorationSteps =
    substantiveBlocks.length > 0
      ? substantiveBlocks.slice(0, 4).map((b, idx) => ({
          number: idx + 1,
          title: b.heading.trim() || b.section.trim() || `Langkah ${idx + 1}`,
          instruction:
            b.body.trim() ||
            'Diskusikan bersama kelompokmu lalu tuliskan hasil pengamatanmu di kotak jawaban.',
        }))
      : [
          {
            number: 1,
            title: 'Amati Contoh di Sekitarmu',
            instruction:
              deck.offlineAlternative ||
              'Gunakan kartu kertas atau benda konkret di kelas untuk mengamati konsep yang dipelajari.',
          },
          {
            number: 2,
            title: 'Coba & Diskusikan Bersama Kelompok',
            instruction:
              deck.classroomStrategy ||
              `Praktikkan langkah belajar ${deck.subjectTopic} secara bergantian bersama teman sebangku.`,
          },
          {
            number: 3,
            title: 'Catat Kesimpulan Sederhana',
            instruction:
              'Tuliskan 1–2 kalimat kesimpulan hasil percobaan kelompokmu dengan bahasamu sendiri.',
          },
        ];

  const matchingPairs = classroom.matchingPairs.slice(0, 5);
  const leftItems = matchingPairs.map((p, idx) => ({
    code: String(idx + 1),
    id: p.id,
    text: p.left,
  }));

  // Shuffle right column deterministically so items don't line up horizontally
  let shuffledRight = deterministicShuffle(matchingPairs, 4);
  if (
    shuffledRight.length > 1 &&
    shuffledRight.every((item, idx) => item.id === matchingPairs[idx].id)
  ) {
    shuffledRight = [...shuffledRight.slice(1), shuffledRight[0]];
  }
  const rightItems = shuffledRight.map((p, idx) => ({
    code: String.fromCharCode(65 + idx),
    id: p.id,
    text: p.right,
  }));

  const answerMap = leftItems.map((left) => {
    const matchedRight = rightItems.find((r) => r.id === left.id);
    return {
      leftCode: left.code,
      rightCode: matchedRight?.code ?? '-',
      leftText: left.text,
      rightText: matchedRight?.text ?? '-',
    };
  });

  const wordPuzzles = classroom.wordBuilderItems.slice(0, 5).map((item, idx) => {
    const cleanWord = item.word.toUpperCase().replace(/[^A-Z]/g, '') || 'BELAJAR';
    const scrambled = generateWordScrambleLetters(cleanWord, idx + 1).join(' - ');
    return {
      number: idx + 1,
      scrambled,
      hint: item.hint,
      answer: cleanWord,
      letterCount: cleanWord.length,
    };
  });

  const quizItems = classroom.quizQuestions.slice(0, 4).map((q, idx) => ({
    number: idx + 1,
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
  }));

  return {
    title: `LKPD Siswa — ${deck.mediaTitle}`,
    subtitle: `${deck.schoolLevel} Kelas ${deck.grade} · Fokus: ${deck.focuses.join(', ')} · Siap Cetak & Luring`,
    schoolName: deck.schoolName,
    teacherName: deck.teacherName,
    schoolLevel: deck.schoolLevel,
    grade: deck.grade,
    focuses: deck.focuses,
    subjectTopic: deck.subjectTopic,
    estimatedMinutes: Math.max(20, classroom.timerDefaultMinutes * 6),
    learningObjective: deck.learningObjective,
    studentInstructions: [
      'Berdoa sebelum mulai belajar dan tuliskan nama atau kelompokmu pada kolom di atas.',
      'Bacalah setiap petunjuk aktivitas dengan tenang; kamu boleh berdiskusi dengan teman sebangku.',
      'Jika mengalami kesulitan, angkat tangan dan tanyakan kepada Bapak/Ibu Guru dengan nyaman.',
      'Periksa kembali seluruh jawabanmu sebelum mengumpulkan lembar kerja ini.',
    ],
    offlineMaterials:
      deck.offlineAlternative ||
      'Pensil, penghapus, pensil warna, kertas lipat / kartu baca cetak, dan benda konkret di sekitar kelas.',
    inclusiveSupportNote:
      deck.inclusiveAdaptation ||
      'Huruf dibuat jelas dan berjarak lega. Murid dapat menjawab dengan tulisan singkat, gambar, atau menjelaskan lisan kepada guru.',
    warmUpPrompt: classroom.whiteboardPrompt,
    explorationSteps,
    visualPracticePrompt: useFractionPractice
      ? `${classroom.fractionPreset.storyContext} Warnai bagian kotak di bawah ini sesuai pecahan ${classroom.fractionPreset.numA}/${classroom.fractionPreset.denA} dan ${classroom.fractionPreset.numB}/${classroom.fractionPreset.denB}, lalu lingkari tanda perbandingan (<, =, atau >).`
      : null,
    literacyVisualPrompt: useFractionPractice
      ? null
      : `Gambarkan peta konsep, sketsa cerita, atau contoh benda nyata yang kamu amati tentang "${deck.subjectTopic}" pada kotak di bawah ini, lalu tuliskan 1 kalimat penjelasannya.`,
    fractionPractice: useFractionPractice
      ? {
          numA: classroom.fractionPreset.numA,
          denA: classroom.fractionPreset.denA,
          numB: classroom.fractionPreset.numB,
          denB: classroom.fractionPreset.denB,
        }
      : undefined,
    matchingActivity: {
      leftItems,
      rightItems,
      answerMap,
    },
    wordPuzzles,
    quizItems,
    reflectionPrompts: [
      'Saya sudah memahami materi hari ini dan siap membantu teman.',
      'Saya mulai paham, tetapi masih ingin berlatih lagi.',
      'Saya masih bingung dan ingin didampingi Bapak/Ibu Guru.',
    ],
    bsanNote:
      deck.bsanLink ||
      'Semua murid berhak belajar dengan aman, nyaman, dan dihargai proses usahanya tanpa takut salah.',
    pelitaLobarNote:
      deck.pelitaLobarLink ||
      'Penguatan literasi, numerasi, dan konteks keseharian Kabupaten Lombok Barat (PELITA LOBAR).',
    customTeacherNote: customTeacherNote?.trim() || undefined,
  };
}

export function exportLkpdPrintableHtml(
  lkpd: StudentLkpdDocument,
  options?: { includeAnswerKey?: boolean; forWordDoc?: boolean }
): string {
  const includeAnswerKey = options?.includeAnswerKey ?? false;
  const forWordDoc = options?.forWordDoc ?? false;

  const fractionStripHtml = lkpd.fractionPractice
    ? `<div class="fraction-box">
        <p style="margin:0 0 8px;font-size:13px;"><strong>Latihan Visual Arsiran:</strong> ${escapeHtml(lkpd.visualPracticePrompt || '')}</p>
        <table style="width:100%;border-collapse:collapse;margin-top:8px;">
          <tr>
            <td style="width:43%;vertical-align:top;padding:6px;">
              <div style="font-weight:700;font-size:13px;margin-bottom:6px;">Arsir ${lkpd.fractionPractice.numA}/${lkpd.fractionPractice.denA} bagian:</div>
              <table style="width:100%;border-collapse:collapse;">
                <tr>${Array.from({ length: lkpd.fractionPractice.denA })
                  .map(
                    () =>
                      `<td style="border:1.5px solid #102C58;height:34px;background:#ffffff;">&nbsp;</td>`
                  )
                  .join('')}</tr>
              </table>
            </td>
            <td style="width:14%;text-align:center;vertical-align:middle;font-weight:800;font-size:16px;color:#102C58;">
              ( &lt; / = / &gt; )
            </td>
            <td style="width:43%;vertical-align:top;padding:6px;">
              <div style="font-weight:700;font-size:13px;margin-bottom:6px;">Arsir ${lkpd.fractionPractice.numB}/${lkpd.fractionPractice.denB} bagian:</div>
              <table style="width:100%;border-collapse:collapse;">
                <tr>${Array.from({ length: lkpd.fractionPractice.denB })
                  .map(
                    () =>
                      `<td style="border:1.5px solid #102C58;height:34px;background:#ffffff;">&nbsp;</td>`
                  )
                  .join('')}</tr>
              </table>
            </td>
          </tr>
        </table>
      </div>`
    : lkpd.literacyVisualPrompt
    ? `<div class="fraction-box">
        <p style="margin:0 0 8px;font-size:13px;"><strong>Kotak Gambar / Peta Konsep Luring:</strong> ${escapeHtml(lkpd.literacyVisualPrompt)}</p>
        <div style="border:1.5px dashed #102C58;border-radius:8px;height:110px;background:#ffffff;margin-top:6px;">&nbsp;</div>
      </div>`
    : '';

  const matchingRowsHtml = lkpd.matchingActivity.leftItems
    .map((left, idx) => {
      const right = lkpd.matchingActivity.rightItems[idx];
      return `<tr>
        <td style="width:44%;border:1px solid #cbd5e1;padding:8px 10px;font-size:13px;"><strong>${escapeHtml(left.code)}.</strong> ${escapeHtml(left.text)}</td>
        <td style="width:12%;text-align:center;font-size:16px;color:#102C58;">○ &nbsp;&nbsp;&nbsp; ○</td>
        <td style="width:44%;border:1px solid #cbd5e1;padding:8px 10px;font-size:13px;"><strong>${escapeHtml(right?.code || '')}.</strong> ${escapeHtml(right?.text || '')}</td>
      </tr>`;
    })
    .join('');

  const wordPuzzlesHtml = lkpd.wordPuzzles
    .map(
      (wp) => `<div style="margin-bottom:10px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;">
        <div style="font-size:13px;"><strong>${wp.number}. Huruf acak:</strong> <span style="font-family:monospace;font-weight:700;letter-spacing:1px;color:#102C58;">${escapeHtml(wp.scrambled)}</span></div>
        <div style="font-size:12px;color:#475569;margin-top:3px;">Petunjuk: ${escapeHtml(wp.hint)}</div>
        <div style="margin-top:8px;font-size:12px;">Jawaban (${wp.letterCount} huruf): ${Array.from({ length: wp.letterCount })
          .map(
            () =>
              `<span style="display:inline-block;width:24px;height:24px;border:1.5px solid #102C58;margin-right:4px;vertical-align:middle;">&nbsp;</span>`
          )
          .join('')}</div>
      </div>`
    )
    .join('');

  const quizHtml = lkpd.quizItems
    .map(
      (q) => `<div style="margin-bottom:12px;page-break-inside:avoid;">
        <div style="font-size:13px;font-weight:700;color:#102C58;">${q.number}. ${escapeHtml(q.question)}</div>
        <div style="margin-top:5px;padding-left:16px;font-size:13px;">
          ${q.options
            .map(
              (opt, idx) =>
                `<div style="margin-bottom:3px;"><strong>${String.fromCharCode(65 + idx)}.</strong> ${escapeHtml(opt)}</div>`
            )
            .join('')}
        </div>
      </div>`
    )
    .join('');

  const answerKeySection = includeAnswerKey
    ? `<section class="page-break" style="margin-top:28px;border-top:2px dashed #102C58;padding-top:18px;">
        <div style="background:#102C58;color:#ffffff;padding:10px 14px;border-radius:8px;">
          <div style="font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#F5B82E;font-weight:700;">Lampiran Khusus Guru (Jangan Dibagikan Bersama Lembar Murid)</div>
          <h2 style="margin:4px 0 0;font-size:18px;color:#ffffff;">Kunci Jawaban &amp; Panduan Pendampingan Luring</h2>
        </div>

        <h3 style="margin:14px 0 6px;font-size:14px;color:#102C58;">1. Kunci Aktivitas Tarik Garis (Mencocokkan)</h3>
        <ul style="margin:0;padding-left:18px;font-size:13px;">
          ${lkpd.matchingActivity.answerMap
            .map(
              (a) =>
                `<li style="margin-bottom:4px;"><strong>${escapeHtml(a.leftCode)} → ${escapeHtml(a.rightCode)}</strong> (${escapeHtml(a.leftText)} = ${escapeHtml(a.rightText)})</li>`
            )
            .join('')}
        </ul>

        <h3 style="margin:14px 0 6px;font-size:14px;color:#102C58;">2. Kunci Aktivitas Susun Kata Kunci</h3>
        <ul style="margin:0;padding-left:18px;font-size:13px;">
          ${lkpd.wordPuzzles
            .map(
              (w) =>
                `<li style="margin-bottom:4px;"><strong>${w.number}. ${escapeHtml(w.answer)}</strong> — ${escapeHtml(w.hint)}</li>`
            )
            .join('')}
        </ul>

        <h3 style="margin:14px 0 6px;font-size:14px;color:#102C58;">3. Kunci &amp; Pembahasan Pilihan Ganda</h3>
        <ol style="margin:0;padding-left:18px;font-size:13px;">
          ${lkpd.quizItems
            .map(
              (q) =>
                `<li style="margin-bottom:6px;"><strong>${String.fromCharCode(65 + q.correctIndex)}</strong> (${escapeHtml(q.options[q.correctIndex] || '')}) — <em>${escapeHtml(q.explanation)}</em></li>`
            )
            .join('')}
        </ol>

        <div style="margin-top:14px;padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;color:#334155;">
          <p style="margin:0 0 4px;"><strong>Penyesuaian Inklusif:</strong> ${escapeHtml(lkpd.inclusiveSupportNote)}</p>
          <p style="margin:0 0 4px;"><strong>Kaitan PELITA LOBAR:</strong> ${escapeHtml(lkpd.pelitaLobarNote)}</p>
          <p style="margin:0;"><strong>Prinsip BSAN:</strong> ${escapeHtml(lkpd.bsanNote)}</p>
        </div>
      </section>`
    : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(lkpd.title)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Arial, "Plus Jakarta Sans", Helvetica, sans-serif;
      color: #1E293B;
      background: ${forWordDoc ? '#ffffff' : '#f1f5f9'};
      margin: 0;
      padding: ${forWordDoc ? '0' : '20px'};
      line-height: 1.5;
    }
    .sheet {
      max-width: 794px;
      margin: 0 auto;
      background: #ffffff;
      padding: ${forWordDoc ? '12px' : '28px 32px'};
      border: ${forWordDoc ? 'none' : '1px solid #cbd5e1'};
      border-radius: ${forWordDoc ? '0' : '12px'};
    }
    .print-bar {
      max-width: 794px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      background: #102C58;
      color: #ffffff;
      padding: 10px 16px;
      border-radius: 10px;
      font-size: 13px;
    }
    .print-btn {
      background: #F5B82E;
      color: #102C58;
      border: none;
      border-radius: 8px;
      padding: 8px 16px;
      font-weight: 700;
      cursor: pointer;
      font-size: 13px;
    }
    .kop {
      border-bottom: 3px solid #102C58;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .kop-tag { font-size: 11px; font-weight: 700; color: #2563EB; text-transform: uppercase; letter-spacing: 0.05em; }
    .kop h1 { margin: 4px 0 2px; font-size: 20px; color: #102C58; }
    .kop-sub { font-size: 12px; color: #475569; margin: 0; }
    .id-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 13px; }
    .id-table td { border: 1px solid #cbd5e1; padding: 7px 10px; }
    .section-title {
      background: #eff6ff;
      border-left: 4px solid #2563EB;
      padding: 6px 10px;
      font-size: 14px;
      font-weight: 700;
      color: #102C58;
      margin: 16px 0 8px;
    }
    .write-lines {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 12px;
      margin-top: 8px;
    }
    .line { border-bottom: 1px dotted #94a3b8; height: 24px; }
    .fraction-box {
      border: 1px solid #bfdbfe;
      background: #f8fafc;
      border-radius: 8px;
      padding: 12px;
      margin-top: 10px;
    }
    .page-break { page-break-before: always; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .print-bar { display: none !important; }
      .sheet { border: none; padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  ${
    forWordDoc
      ? ''
      : `<div class="print-bar">
    <span><strong>LKPD Siswa Luring (A4)</strong> · Digital Teacher Studio · Komdigi × INOVASI Lombok Barat</span>
    <button type="button" class="print-btn" onclick="window.print()">Cetak / Simpan PDF (A4)</button>
  </div>`
  }

  <main class="sheet">
    <header class="kop">
      <div class="kop-tag">Lembar Kerja Peserta Didik (LKPD) Luring · Komdigi × INOVASI Kabupaten Lombok Barat</div>
      <h1>${escapeHtml(lkpd.title)}</h1>
      <p class="kop-sub">${escapeHtml(lkpd.schoolName)} · Guru: ${escapeHtml(lkpd.teacherName)} · ${escapeHtml(lkpd.schoolLevel)} Kelas ${lkpd.grade} · Estimasi ${lkpd.estimatedMinutes} menit</p>
    </header>

    <table class="id-table">
      <tr>
        <td style="width:50%;"><strong>Nama Murid:</strong> _______________________________</td>
        <td style="width:50%;"><strong>Kelas / Kelompok:</strong> ${escapeHtml(lkpd.schoolLevel)} Kelas ${lkpd.grade} / ____________</td>
      </tr>
      <tr>
        <td><strong>Topik / Materi:</strong> ${escapeHtml(lkpd.subjectTopic)}</td>
        <td><strong>Tanggal:</strong> _______________________________</td>
      </tr>
    </table>

    <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;font-size:13px;">
      <p style="margin:0 0 6px;"><strong>Tujuan Belajar Hari Ini:</strong> ${escapeHtml(lkpd.learningObjective)}</p>
      <p style="margin:0 0 6px;"><strong>Alat &amp; Bahan Luring:</strong> ${escapeHtml(lkpd.offlineMaterials)}</p>
      <p style="margin:0;"><strong>Petunjuk Pengerjaan:</strong></p>
      <ol style="margin:4px 0 0;padding-left:18px;font-size:12.5px;">
        ${lkpd.studentInstructions.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
      </ol>
      ${
        lkpd.customTeacherNote
          ? `<p style="margin:8px 0 0;padding-top:6px;border-top:1px dashed #cbd5e1;"><strong>Catatan Guru:</strong> ${escapeHtml(lkpd.customTeacherNote)}</p>`
          : ''
      }
    </div>

    <div class="section-title">Aktivitas 1 — Ayo Mengamati &amp; Menjawab Pemantik</div>
    <p style="margin:0;font-size:13px;"><strong>Pertanyaan Pemantik:</strong> ${escapeHtml(lkpd.warmUpPrompt)}</p>
    <div class="write-lines">
      <div style="font-size:12px;color:#64748b;margin-bottom:4px;">Tuliskan pendapat atau jawabanmu dengan bahasamu sendiri:</div>
      <div class="line"></div>
      <div class="line"></div>
      <div class="line"></div>
    </div>

    <div class="section-title">Aktivitas 2 — Eksplorasi Mandiri / Kelompok (Luring)</div>
    <ol style="margin:0;padding-left:18px;font-size:13px;">
      ${lkpd.explorationSteps
        .map(
          (step) =>
            `<li style="margin-bottom:6px;"><strong>${escapeHtml(step.title)}:</strong> ${escapeHtml(step.instruction)}</li>`
        )
        .join('')}
    </ol>
    ${fractionStripHtml}
    <div class="write-lines">
      <div style="font-size:12px;color:#64748b;margin-bottom:4px;">Catatan hasil percobaan / temuan kelompok kami:</div>
      <div class="line"></div>
      <div class="line"></div>
    </div>

    <div class="section-title">Aktivitas 3 — Tarik Garis Mencocokkan Konsep &amp; Penjelasan</div>
    <p style="margin:0 0 8px;font-size:12.5px;color:#475569;">Hubungkan lingkaran (○) di kolom kiri dengan pasangan yang tepat di kolom kanan menggunakan pensil.</p>
    <table style="width:100%;border-collapse:collapse;">
      ${matchingRowsHtml}
    </table>

    <div class="section-title">Aktivitas 4 — Tebak &amp; Susun Kata Kunci Pembelajaran</div>
    <p style="margin:0 0 8px;font-size:12.5px;color:#475569;">Susunlah huruf acak berikut menjadi kata kunci yang benar berdasarkan petunjuknya.</p>
    ${wordPuzzlesHtml}

    <div class="section-title">Aktivitas 5 — Latihan Pemahaman (Beri Tanda Silang X pada Jawaban yang Tepat)</div>
    ${quizHtml}

    <div class="section-title">Aktivitas 6 — Refleksi Diri Murid (Belajar Aman &amp; Nyaman)</div>
    <div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;font-size:13px;">
      <p style="margin:0 0 6px;">Beri tanda centang (✓) pada kotak yang menggambarkan perasaan belajarmu hari ini:</p>
      ${lkpd.reflectionPrompts
        .map(
          (prompt) =>
            `<div style="margin-bottom:5px;"><span style="display:inline-block;width:15px;height:15px;border:1.5px solid #102C58;margin-right:8px;vertical-align:middle;">&nbsp;</span>${escapeHtml(prompt)}</div>`
        )
        .join('')}
      <div style="margin-top:8px;font-size:12.5px;">Hal yang paling aku sukai dari pelajaran hari ini: ______________________________________________</div>
    </div>

    ${answerKeySection}
  </main>
</body>
</html>`;
}

export function exportLkpdPdfBlob(
  lkpd: StudentLkpdDocument,
  options?: { includeAnswerKey?: boolean }
): Blob {
  const includeAnswerKey = options?.includeAnswerKey ?? false;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > 282) {
      doc.addPage();
      y = 16;
    }
  };

  const addSectionHeader = (title: string) => {
    ensureSpace(14);
    doc.setFillColor(239, 246, 255);
    doc.rect(margin, y, contentWidth, 7.5, 'F');
    doc.setFillColor(37, 99, 235);
    doc.rect(margin, y, 2, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(16, 44, 88);
    doc.text(title, margin + 4.5, y + 5.2);
    y += 10.5;
  };

  const addWrappedText = (text: string, fontSize = 9.5, isBold = false, indent = 0) => {
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(text, contentWidth - indent) as string[];
    const lineHeight = fontSize * 0.45;
    ensureSpace(lines.length * lineHeight + 2);
    doc.text(lines, margin + indent, y);
    y += lines.length * lineHeight + 1.8;
  };

  // Header Banner
  doc.setFillColor(16, 44, 88);
  doc.rect(margin, y, contentWidth, 18, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(245, 184, 46);
  doc.text('LEMBAR KERJA PESERTA DIDIK (LKPD) LURING · KOMDIGI x INOVASI LOMBOK BARAT', margin + 4, y + 5.5);
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  const titleLines = doc.splitTextToSize(lkpd.title, contentWidth - 8) as string[];
  doc.text(titleLines[0] || lkpd.title, margin + 4, y + 11.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(
    `${lkpd.schoolName} | ${lkpd.schoolLevel} Kelas ${lkpd.grade} | Guru: ${lkpd.teacherName}`,
    margin + 4,
    y + 16
  );
  y += 22;

  // Student Identity Box (Zero PII - blank writable lines)
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(16, 44, 88);
  doc.text('Nama Murid: ________________________________', margin + 3, y + 5.5);
  doc.text(`Kelas / Kelompok: ${lkpd.schoolLevel} ${lkpd.grade} / _____________`, margin + 96, y + 5.5);
  doc.text(`Topik: ${lkpd.subjectTopic.slice(0, 38)}`, margin + 3, y + 11.5);
  doc.text('Tanggal: _______________________', margin + 96, y + 11.5);
  y += 18;

  // Objective & Offline Materials
  addWrappedText(`Tujuan Belajar: ${lkpd.learningObjective}`, 9.5, true);
  addWrappedText(`Alat & Bahan Luring: ${lkpd.offlineMaterials}`, 9, false);
  if (lkpd.customTeacherNote) {
    addWrappedText(`Catatan Guru: ${lkpd.customTeacherNote}`, 9, true);
  }
  y += 1.5;

  // Activity 1: Warm-up
  addSectionHeader('Aktivitas 1 — Ayo Mengamati & Menjawab Pemantik');
  addWrappedText(`Pertanyaan Pemantik: ${lkpd.warmUpPrompt}`, 9.5, true);
  ensureSpace(22);
  doc.setDrawColor(148, 163, 184);
  for (let i = 0; i < 3; i++) {
    y += 6.5;
    doc.line(margin + 2, y, pageWidth - margin - 2, y);
  }
  y += 5;

  // Activity 2: Exploration Steps + optional fraction boxes
  addSectionHeader('Aktivitas 2 — Eksplorasi Mandiri / Kelompok (Luring)');
  lkpd.explorationSteps.forEach((step) => {
    addWrappedText(`${step.number}. ${step.title}: ${step.instruction}`, 9.2, false, 2);
  });

  if (lkpd.fractionPractice) {
    ensureSpace(24);
    const { numA, denA, numB, denB } = lkpd.fractionPractice;
    addWrappedText(`Arsir kotak pecahan ${numA}/${denA} dan ${numB}/${denB}, lalu lingkari tanda (< / = / >):`, 9, true);
    const barW = 72;
    const drawEmptyBar = (xStart: number, den: number) => {
      const cellW = barW / Math.max(1, den);
      doc.setDrawColor(16, 44, 88);
      for (let i = 0; i < den; i++) {
        doc.rect(xStart + i * cellW, y, cellW, 9);
      }
    };
    drawEmptyBar(margin + 2, denA);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('<  =  >', margin + 82, y + 6);
    drawEmptyBar(margin + 104, denB);
    y += 13;
  } else if (lkpd.literacyVisualPrompt) {
    ensureSpace(34);
    addWrappedText(`Kotak Gambar / Peta Konsep Luring: ${lkpd.literacyVisualPrompt}`, 9, true);
    doc.setDrawColor(16, 44, 88);
    doc.rect(margin + 2, y, contentWidth - 4, 24);
    y += 28;
  }

  // Activity 3: Matching
  addSectionHeader('Aktivitas 3 — Tarik Garis Mencocokkan Konsep & Penjelasan');
  addWrappedText('Hubungkan nomor di kolom kiri dengan huruf pasangan yang tepat di kolom kanan:', 8.8, false);
  lkpd.matchingActivity.leftItems.forEach((left, idx) => {
    const right = lkpd.matchingActivity.rightItems[idx];
    const leftLines = doc.splitTextToSize(`${left.code}. ${left.text}`, 76) as string[];
    const rightLines = doc.splitTextToSize(`${right?.code || ''}. ${right?.text || ''}`, 76) as string[];
    const rowH = Math.max(leftLines.length, rightLines.length) * 4.4 + 4;
    ensureSpace(rowH + 2);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, 80, rowH);
    doc.rect(margin + 100, y, 80, rowH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(30, 41, 59);
    doc.text(leftLines, margin + 2, y + 4.5);
    doc.text('o       o', margin + 84.5, y + rowH / 2 + 1);
    doc.text(rightLines, margin + 102, y + 4.5);
    y += rowH + 1.5;
  });
  y += 2;

  // Activity 4: Word Builder
  addSectionHeader('Aktivitas 4 — Tebak & Susun Kata Kunci Pembelajaran');
  lkpd.wordPuzzles.forEach((wp) => {
    ensureSpace(16);
    addWrappedText(`${wp.number}. Huruf acak: ${wp.scrambled}`, 9.2, true, 1);
    addWrappedText(`Petunjuk: ${wp.hint}`, 8.8, false, 4);
    const boxSize = 5.5;
    doc.setDrawColor(16, 44, 88);
    for (let i = 0; i < Math.min(wp.letterCount, 14); i++) {
      doc.rect(margin + 4 + i * (boxSize + 1.5), y, boxSize, boxSize);
    }
    y += boxSize + 4;
  });

  // Activity 5: Multiple Choice Quiz
  addSectionHeader('Aktivitas 5 — Latihan Pemahaman (Beri Tanda Silang X)');
  lkpd.quizItems.forEach((q) => {
    ensureSpace(24);
    addWrappedText(`${q.number}. ${q.question}`, 9.3, true);
    q.options.forEach((opt, idx) => {
      addWrappedText(`${String.fromCharCode(65 + idx)}. ${opt}`, 8.8, false, 5);
    });
    y += 1.5;
  });

  // Activity 6: Reflection
  addSectionHeader('Aktivitas 6 — Refleksi Diri Murid (Belajar Aman & Nyaman)');
  lkpd.reflectionPrompts.forEach((prompt) => {
    ensureSpace(8);
    doc.setDrawColor(16, 44, 88);
    doc.rect(margin + 2, y - 3.2, 4, 4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(prompt, margin + 8.5, y);
    y += 6.5;
  });

  // Optional Separate Teacher Answer Key Page
  if (includeAnswerKey) {
    doc.addPage();
    y = 16;
    doc.setFillColor(16, 44, 88);
    doc.rect(margin, y, contentWidth, 14, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(255, 255, 255);
    doc.text('KUNCI JAWABAN & PANDUAN GURU (HALAMAN TERPISAH)', margin + 4, y + 9);
    y += 19;

    addSectionHeader('Kunci Aktivitas 3 — Mencocokkan');
    lkpd.matchingActivity.answerMap.forEach((a) => {
      addWrappedText(`${a.leftCode} -> ${a.rightCode}: ${a.leftText} = ${a.rightText}`, 9, false, 2);
    });

    addSectionHeader('Kunci Aktivitas 4 — Susun Kata Kunci');
    lkpd.wordPuzzles.forEach((wp) => {
      addWrappedText(`${wp.number}. ${wp.answer} (${wp.hint})`, 9, false, 2);
    });

    addSectionHeader('Kunci Aktivitas 5 — Pilihan Ganda & Pembahasan');
    lkpd.quizItems.forEach((q) => {
      const letter = String.fromCharCode(65 + q.correctIndex);
      addWrappedText(`${q.number}. Jawaban ${letter}: ${q.explanation}`, 9, false, 2);
    });

    addSectionHeader('Catatan Inklusif, PELITA LOBAR & BSAN');
    addWrappedText(`Inklusif: ${lkpd.inclusiveSupportNote}`, 8.8, false, 2);
    addWrappedText(`PELITA LOBAR: ${lkpd.pelitaLobarNote}`, 8.8, false, 2);
    addWrappedText(`BSAN: ${lkpd.bsanNote}`, 8.8, false, 2);
  }

  return doc.output('blob');
}
