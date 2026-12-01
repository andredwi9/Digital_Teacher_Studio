import type {
  InteractiveClassroomData,
  PresentationDeck,
  PresentationSlide,
  PresentationThemeId,
  StudioProject,
} from '../types/studio';
import {
  computeLearningMediaSignature,
  deriveClassroomDataFromMedia,
} from './classroomSync';
import {
  buildEduGameChallenges,
  buildMemoryGameCards,
  buildStudentLkpdFromDeck,
} from './lkpdBuilder';
import { extractHtmlMiniAppCode } from './prompts';

export function resolveSyncedClassroomForProject(
  project: StudioProject
): InteractiveClassroomData {
  const sig = computeLearningMediaSignature(project.learningMedia);
  if (
    project.interactiveClassroom &&
    project.interactiveClassroom.syncedFromSignature === sig
  ) {
    return project.interactiveClassroom;
  }
  return deriveClassroomDataFromMedia(project.learningMedia);
}

export function buildInteractivePresentationDeck(project: StudioProject): PresentationDeck {
  const media = project.learningMedia;
  const classroom = resolveSyncedClassroomForProject(project);
  const miniAppHtml = extractHtmlMiniAppCode(media.aiPastedResult);

  const mediaTitle =
    media.title.trim() || media.subjectTopic.trim() || project.name.trim() || 'Presentasi Pembelajaran Interaktif';
  const topic = media.subjectTopic.trim() || mediaTitle;
  const focusLine = media.focuses.join(' · ') || 'Pembelajaran';
  const filledBlocks = media.templateBlocks.filter(
    (b) => b.body.trim().length > 0 || (b.heading.trim().length > 0 && b.teacherNote.trim().length > 0)
  );

  const slides: PresentationSlide[] = [
    {
      id: 'pres-cover',
      type: 'cover',
      badge: `${media.schoolLevel} Kelas ${media.grade} · ${focusLine}`,
      title: mediaTitle,
      subtitle: `${topic} — ${media.mediaType}`,
      teacherNote:
        media.classroomStrategy.trim() ||
        'Sapa murid dengan hangat, sampaikan topik hari ini, dan ajak murid menebak isi pembelajaran.',
    },
    {
      id: 'pres-objectives',
      type: 'objectives',
      badge: 'Tujuan & Pemantik · LK 1',
      title: 'Apa yang Akan Kita Pelajari Hari Ini?',
      subtitle: classroom.whiteboardPrompt,
      teacherNote:
        media.studentDifficulties.trim()
          ? `Hal yang perlu diwaspadai: ${media.studentDifficulties.trim()}`
          : 'Gali pengetahuan awal murid sebelum masuk ke eksplorasi utama.',
    },
    {
      id: 'pres-steps',
      type: 'lesson-steps',
      badge: `Alur Aktivitas · ${media.templateName}`,
      title: 'Langkah Belajar Bersama di Kelas',
      subtitle:
        filledBlocks.length > 0
          ? `${filledBlocks.length} tahapan aktivitas interaktif dari rancangan LK 1`
          : 'Tahapan apersepsi, eksplorasi aktif, dan refleksi bersama',
      teacherNote:
        media.classroomStrategy.trim() ||
        'Ketuk setiap kartu tahapan bersama murid untuk menandai progres belajar di layar PID.',
    },
    {
      id: 'pres-visual',
      type: 'visual-lab',
      badge: 'Eksplorasi Visual · Interactive Classroom',
      title:
        classroom.recommendedTool === 'shapes'
          ? 'Eksplorasi Bangun Datar Interaktif'
          : classroom.recommendedTool === 'counting'
          ? 'Eksplorasi Berhitung Visual'
          : 'Eksplorasi Visual Interaktif PID',
      subtitle:
        classroom.recommendedTool === 'counting'
          ? classroom.countingPreset.storyContext
          : classroom.fractionPreset.storyContext,
      teacherNote:
        'Ajak 2–3 murid maju bergantian menggunakan Pengacak Nomor Absen untuk menyentuh layar PID.',
    },
    {
      id: 'pres-flashcards',
      type: 'flashcards',
      badge: `Kartu Belajar · ${classroom.flashcards.length} Kartu`,
      title: 'Tebak Konsep lewat Flashcard Interaktif',
      subtitle: 'Ketuk kartu di layar untuk membalik pertanyaan dan penjelasan bersama kelas.',
      teacherNote:
        'Beri waktu 10 detik untuk berdiskusi dengan teman sebangku sebelum membalik kartu.',
    },
    {
      id: 'pres-matching',
      type: 'matching',
      badge: `Permainan · ${classroom.matchingPairs.length} Pasangan`,
      title: 'Cocokkan Konsep & Penjelasan',
      subtitle: 'Pilih kartu di kolom kiri lalu ketuk pasangan yang tepat di kolom kanan.',
      teacherNote:
        'Dorong murid menjelaskan alasan mereka memilih pasangan tersebut secara lisan (prinsip BSAN).',
    },
    {
      id: 'pres-wordbuilder',
      type: 'wordbuilder',
      badge: `Literasi · ${classroom.wordBuilderItems.length} Kata Kunci`,
      title: 'Susun Kata Kunci Pembelajaran',
      subtitle: 'Ketuk huruf acak secara berurutan sesuai petunjuk materi hari ini.',
      teacherNote:
        'Latih pelafalan dan makna setiap kata kunci bersama seluruh kelas setelah kata terbentuk.',
    },
    {
      id: 'pres-quiz',
      type: 'quiz',
      badge: `Kuis Kelas · ${classroom.quizQuestions.length} Soal`,
      title: 'Kuis Interaktif & Pembahasan Langsung',
      subtitle: 'Uji pemahaman bersama dengan umpan balik positif yang ramah anak.',
      teacherNote:
        media.bsanLink.trim() ||
        'Apresiasi setiap keberanian murid menjawab; gunakan pembahasan untuk meluruskan miskonsepsi tanpa mempermalukan.',
    },
    {
      id: 'pres-edugame',
      type: 'edu-game',
      badge: 'Game Edukatif · Tangga Pintar & Memori',
      title: 'Game Edukatif Kelas Berbasis Materi',
      subtitle: 'Bermain Petualangan Tangga Pintar (Tim A vs Tim B) atau Kartu Memori Pasangan langsung di PID.',
      teacherNote:
        'Bagi kelas menjadi Tim A dan Tim B secara ramah anak (prinsip BSAN). Fokus pada kerja sama dan penjelasan konsep, bukan sekadar menang-kalah.',
    },
    {
      id: 'pres-lkpd',
      type: 'lkpd-offline',
      badge: 'LKPD Siswa Luring · Siap Cetak A4',
      title: 'Lembar Kerja Peserta Didik (LKPD) Luring',
      subtitle: 'Paket lembar kerja siap cetak (PDF, Word, HTML) untuk dipakai murid saat tanpa internet atau listrik.',
      teacherNote:
        media.offlineAlternative.trim()
          ? `Siapkan fotokopi LKPD sebelum pelajaran. Alternatif luring: ${media.offlineAlternative.trim()}`
          : 'Unduh LKPD tanpa kunci jawaban untuk dibagikan ke murid, lalu simpan halaman kunci jawaban untuk panduan guru.',
    },
  ];

  if (miniAppHtml) {
    slides.push({
      id: 'pres-miniapp',
      type: 'miniapp',
      badge: 'Mini App Interaktif · Hasil LK 1',
      title: 'Eksplorasi Mini App Pembelajaran',
      subtitle: 'Aplikasi pembelajaran mandiri dari rancangan prompt Gemini Canvas / ChatGPT Anda.',
      teacherNote:
        'Jalankan langsung di layar PID atau bagikan berkas HTML luring kepada rekan guru.',
    });
  }

  slides.push({
    id: 'pres-closing',
    type: 'closing',
    badge: 'Refleksi · Luring · Inklusif · BSAN',
    title: 'Refleksi Kelas & Tindak Lanjut',
    subtitle: 'Cek perasaan belajar murid dan rangkuman dukungan luring serta inklusif.',
    teacherNote:
      media.offlineAlternative.trim()
        ? `Alternatif luring: ${media.offlineAlternative.trim()}`
        : 'Tutup sesi dengan apresiasi bersama dan cek pemahaman seluruh murid secara aman.',
  });

  return {
    projectId: project.id,
    projectName: project.name,
    teacherName: project.teacherName.trim() || 'Guru SD/MI',
    schoolName: project.schoolName.trim() || 'Satuan Pendidikan Lombok Barat',
    mediaTitle,
    schoolLevel: media.schoolLevel,
    grade: media.grade,
    focuses: media.focuses,
    mediaType: media.mediaType,
    subjectTopic: topic,
    learningObjective:
      media.learningObjective.trim() ||
      `Memahami konsep inti ${topic} sesuai jenjang ${media.schoolLevel} Kelas ${media.grade}.`,
    studentDifficulties: media.studentDifficulties.trim(),
    classroomStrategy: media.classroomStrategy.trim(),
    offlineAlternative: media.offlineAlternative.trim(),
    inclusiveAdaptation: media.inclusiveAdaptation.trim(),
    pelitaLobarLink: media.pelitaLobarLink.trim(),
    bsanLink: media.bsanLink.trim(),
    templateBlocks: filledBlocks,
    miniAppHtml,
    classroom,
    slides,
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

export function exportInteractivePresentationHtml(
  deck: PresentationDeck,
  themeId: PresentationThemeId = 'navy-editorial',
  enabledSlideIds?: string[]
): string {
  const activeSlides = enabledSlideIds
    ? deck.slides.filter((s) => enabledSlideIds.includes(s.id))
    : deck.slides;
  const finalSlides = activeSlides.length > 0 ? activeSlides : [deck.slides[0]];

  const themePalette =
    themeId === 'bright-pid'
      ? {
          bg: '#F0F6FF',
          cardBg: '#FFFFFF',
          accent: '#F5B82E',
          primary: '#2563EB',
          navy: '#102C58',
          text: '#0F172A',
        }
      : themeId === 'high-contrast'
      ? {
          bg: '#FFFFFF',
          cardBg: '#FFFFFF',
          accent: '#F5B82E',
          primary: '#102C58',
          navy: '#0A192F',
          text: '#000000',
        }
      : {
          bg: '#F8FAFC',
          cardBg: '#FFFFFF',
          accent: '#F5B82E',
          primary: '#2563EB',
          navy: '#102C58',
          text: '#1E293B',
        };

  const payload = {
    meta: {
      mediaTitle: deck.mediaTitle,
      schoolLevel: deck.schoolLevel,
      grade: deck.grade,
      focuses: deck.focuses,
      mediaType: deck.mediaType,
      teacherName: deck.teacherName,
      schoolName: deck.schoolName,
      subjectTopic: deck.subjectTopic,
      learningObjective: deck.learningObjective,
      studentDifficulties: deck.studentDifficulties,
      classroomStrategy: deck.classroomStrategy,
      offlineAlternative: deck.offlineAlternative,
      inclusiveAdaptation: deck.inclusiveAdaptation,
      pelitaLobarLink: deck.pelitaLobarLink,
      bsanLink: deck.bsanLink,
      templateBlocks: deck.templateBlocks,
    },
    classroom: deck.classroom,
    eduGame: {
      challenges: buildEduGameChallenges(deck),
      memoryCards: buildMemoryGameCards(deck),
    },
    lkpd: buildStudentLkpdFromDeck(deck),
    slides: finalSlides,
  };

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(deck.mediaTitle)} — Presentasi Interaktif PID</title>
  <style>
    :root {
      --bg: ${themePalette.bg};
      --card: ${themePalette.cardBg};
      --navy: ${themePalette.navy};
      --primary: ${themePalette.primary};
      --accent: ${themePalette.accent};
      --text: ${themePalette.text};
      --success: #16A34A;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Plus Jakarta Sans", system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    header {
      background: var(--navy);
      color: #fff;
      padding: 12px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .brand { font-weight: 800; font-size: 14px; letter-spacing: -0.01em; }
    .subbrand { font-size: 12px; color: #cbd5e1; }
    .toolbar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    button {
      font: inherit;
      cursor: pointer;
      border-radius: 10px;
      border: 1px solid #cbd5e1;
      background: #fff;
      color: var(--navy);
      padding: 8px 14px;
      font-size: 13px;
      font-weight: 700;
      min-height: 40px;
    }
    button.primary { background: var(--primary); color: #fff; border-color: var(--primary); }
    button.accent { background: var(--accent); color: var(--navy); border-color: var(--accent); }
    button:disabled { opacity: 0.45; cursor: not-allowed; }
    main {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .stage {
      width: 100%;
      max-width: 1080px;
      min-height: 580px;
      background: var(--card);
      border: 2px solid #e2e8f0;
      border-radius: 20px;
      padding: 36px;
      box-shadow: 0 12px 32px rgba(16, 44, 88, 0.08);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 20px;
    }
    .stage.cover {
      background: linear-gradient(135deg, var(--navy) 0%, #173B75 100%);
      color: #fff;
      border-color: var(--navy);
    }
    .badge {
      display: inline-block;
      font-size: 12px;
      font-weight: 700;
      color: var(--primary);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .stage.cover .badge { color: var(--accent); }
    h1 { margin: 8px 0 0; font-size: clamp(26px, 3.6vw, 44px); line-height: 1.15; }
    h2 { margin: 6px 0 0; font-size: clamp(22px, 2.8vw, 32px); color: var(--navy); line-height: 1.2; }
    .lead { font-size: 16px; line-height: 1.6; color: #475569; margin: 10px 0 0; }
    .stage.cover .lead { color: #e2e8f0; }
    .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    .box {
      border: 1px solid #cbd5e1;
      border-radius: 14px;
      padding: 18px;
      background: #f8fafc;
    }
    .flashcard {
      min-height: 220px;
      border-radius: 18px;
      padding: 28px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      font-size: 22px;
      font-weight: 800;
      border: 2px solid var(--navy);
      background: var(--navy);
      color: #fff;
      width: 100%;
    }
    .flashcard.flipped { background: #eff6ff; color: var(--navy); border-color: var(--primary); }
    .option-btn { width: 100%; text-align: left; padding: 14px 16px; font-weight: 600; }
    .option-btn.correct { background: #f0fdf4; border-color: var(--success); color: var(--success); }
    .option-btn.wrong { background: #fef2f2; border-color: #dc2626; color: #b91c1c; }
    .letter-row { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
    .slot {
      width: 48px; height: 48px; border: 2px solid var(--navy); border-radius: 10px;
      display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 800; background: #fff;
    }
    footer {
      background: #fff;
      border-top: 1px solid #e2e8f0;
      padding: 12px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .progress { font-size: 13px; font-weight: 700; color: var(--navy); font-variant-numeric: tabular-nums; }
  </style>
</head>
<body>
  <header>
    <div>
      <div class="brand">${escapeHtml(deck.mediaTitle)}</div>
      <div class="subbrand">${escapeHtml(deck.teacherName)} · ${escapeHtml(deck.schoolName)} · Komdigi × INOVASI Lombok Barat</div>
    </div>
    <div class="toolbar">
      <button type="button" id="btn-rand">Acak Absen</button>
      <button type="button" id="btn-fs" class="accent">Layar Penuh</button>
    </div>
  </header>

  <main>
    <article id="stage" class="stage" aria-live="polite"></article>
  </main>

  <footer>
    <button type="button" id="btn-prev">← Sebelumnya</button>
    <div class="progress" id="progress-label">Slide 1</div>
    <button type="button" id="btn-next" class="primary">Berikutnya →</button>
  </footer>

  <script>
    const DATA = ${safeJsonForScript(payload)};
    let slideIdx = 0;
    let fcIdx = 0, fcFlipped = false;
    let matchLeft = null, matchedIds = [];
    let wordIdx = 0, pickedLetters = [];
    let quizIdx = 0, quizSelected = null, quizScore = 0;
    let gameMode = "board", gameTurn = 0, teamPos = [0, 0], teamScore = [0, 0], pendingRoll = 0, activeChallengeIdx = null, gameFeedback = "";
    let memFlipped = [], memMatched = [], memMoves = 0;
    let numA = DATA.classroom.fractionPreset.numA || 1, denA = DATA.classroom.fractionPreset.denA || 2;
    let numB = DATA.classroom.fractionPreset.numB || 1, denB = DATA.classroom.fractionPreset.denB || 4;
    let moodCounts = { paham: 0, latihan: 0, bantuan: 0 };

    function esc(s) {
      return String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    }

    function scramble(word, seed) {
      const arr = String(word || "BELAJAR").toUpperCase().split("");
      for (let i = arr.length - 1; i > 0; i--) {
        const j = (i * 7 + seed + 3) % (i + 1);
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }

    function render() {
      const s = DATA.slides[slideIdx];
      const stage = document.getElementById("stage");
      stage.className = "stage" + (s.type === "cover" ? " cover" : "");
      document.getElementById("progress-label").textContent = "Slide " + (slideIdx + 1) + " / " + DATA.slides.length + " · " + s.badge;
      document.getElementById("btn-prev").disabled = slideIdx === 0;
      document.getElementById("btn-next").disabled = slideIdx === DATA.slides.length - 1;

      if (s.type === "cover") {
        stage.innerHTML = '<div><span class="badge">' + esc(s.badge) + '</span><h1>' + esc(s.title) + '</h1><p class="lead">' + esc(s.subtitle) + '</p></div>'
          + '<div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;">'
          + '<div><div style="font-weight:700;">' + esc(DATA.meta.teacherName) + '</div><div style="font-size:13px;color:#cbd5e1;">' + esc(DATA.meta.schoolName) + ' · Digital Teacher Studio</div></div>'
          + '<button type="button" class="accent" onclick="goNext()">Mulai Pembelajaran →</button></div>';
        return;
      }

      if (s.type === "objectives") {
        stage.innerHTML = '<div><span class="badge">' + esc(s.badge) + '</span><h2>' + esc(s.title) + '</h2></div>'
          + '<div class="grid2">'
          + '<div class="box"><strong>Tujuan Pembelajaran</strong><p class="lead" style="font-size:15px;">' + esc(DATA.meta.learningObjective) + '</p></div>'
          + '<div class="box"><strong>Pertanyaan Pemantik & Fokus</strong><p class="lead" style="font-size:15px;">' + esc(s.subtitle) + '</p>'
          + (DATA.meta.studentDifficulties ? '<p style="font-size:13px;color:#64748b;margin-top:8px;">Catatan kesulitan: ' + esc(DATA.meta.studentDifficulties) + '</p>' : '')
          + '</div></div>'
          + '<div style="font-size:13px;color:#64748b;">' + esc(DATA.meta.classroomStrategy) + '</div>';
        return;
      }

      if (s.type === "lesson-steps") {
        const blocks = DATA.meta.templateBlocks.length ? DATA.meta.templateBlocks : [
          { section: "Tahap 1", heading: "Apersepsi", body: DATA.classroom.whiteboardPrompt },
          { section: "Tahap 2", heading: "Eksplorasi Inti", body: DATA.meta.classroomStrategy || DATA.meta.learningObjective },
          { section: "Tahap 3", heading: "Refleksi", body: "Menyimpulkan hasil belajar bersama di kelas." }
        ];
        stage.innerHTML = '<div><span class="badge">' + esc(s.badge) + '</span><h2>' + esc(s.title) + '</h2></div>'
          + '<div class="grid2">' + blocks.map(function(b, i) {
            return '<div class="box"><div style="font-size:12px;font-weight:700;color:#2563EB;">' + esc(b.section || ("Langkah " + (i+1))) + '</div><div style="font-weight:800;margin-top:4px;">' + esc(b.heading) + '</div><p style="font-size:14px;color:#334155;margin:6px 0 0;">' + esc(b.body) + '</p></div>';
          }).join("") + '</div><div></div>';
        return;
      }

      if (s.type === "visual-lab") {
        const pctA = Math.round((numA / denA) * 100);
        const pctB = Math.round((numB / denB) * 100);
        const rel = Math.abs(numA/denA - numB/denB) < 0.0001 ? "=" : (numA/denA > numB/denB ? ">" : "<");
        stage.innerHTML = '<div><span class="badge">' + esc(s.badge) + '</span><h2>' + esc(s.title) + '</h2><p class="lead">' + esc(s.subtitle) + '</p></div>'
          + '<div class="grid2">'
          + '<div class="box"><div style="font-size:28px;font-weight:800;color:#2563EB;">' + numA + '/' + denA + ' (' + pctA + '%)</div>'
          + '<div style="display:grid;grid-template-columns:repeat(' + denA + ',1fr);gap:2px;margin:12px 0;">' + Array.from({length:denA}, function(_,i){ return '<div style="height:34px;border:1px solid #102C58;background:' + (i<numA ? '#2563EB' : '#fff') + '"></div>'; }).join("") + '</div>'
          + '<label style="font-size:12px;display:block;">Pembilang A: <input type="range" min="0" max="' + denA + '" value="' + numA + '" oninput="numA=+this.value;render();" /></label>'
          + '<label style="font-size:12px;display:block;">Penyebut A: <input type="range" min="1" max="12" value="' + denA + '" oninput="denA=+this.value;if(numA>denA)numA=denA;render();" /></label></div>'
          + '<div class="box"><div style="font-size:28px;font-weight:800;color:#D97706;">' + numB + '/' + denB + ' (' + pctB + '%)</div>'
          + '<div style="display:grid;grid-template-columns:repeat(' + denB + ',1fr);gap:2px;margin:12px 0;">' + Array.from({length:denB}, function(_,i){ return '<div style="height:34px;border:1px solid #102C58;background:' + (i<numB ? '#F5B82E' : '#fff') + '"></div>'; }).join("") + '</div>'
          + '<label style="font-size:12px;display:block;">Pembilang B: <input type="range" min="0" max="' + denB + '" value="' + numB + '" oninput="numB=+this.value;render();" /></label>'
          + '<label style="font-size:12px;display:block;">Penyebut B: <input type="range" min="1" max="12" value="' + denB + '" oninput="denB=+this.value;if(numB>denB)numB=denB;render();" /></label></div>'
          + '</div><div style="text-align:center;font-size:20px;font-weight:800;color:#102C58;">Kesimpulan Visual: ' + numA + '/' + denA + ' ' + rel + ' ' + numB + '/' + denB + '</div>';
        return;
      }

      if (s.type === "flashcards") {
        const cards = DATA.classroom.flashcards;
        const c = cards[fcIdx % cards.length];
        stage.innerHTML = '<div><span class="badge">' + esc(s.badge) + '</span><h2>' + esc(s.title) + '</h2></div>'
          + '<button type="button" class="flashcard' + (fcFlipped ? ' flipped' : '') + '" onclick="fcFlipped=!fcFlipped;render();">'
          + '<span style="font-size:12px;margin-bottom:10px;opacity:0.85;">' + (fcFlipped ? 'JAWABAN · Ketuk untuk kembali' : 'KONSEP · Ketuk untuk balik') + '</span>'
          + '<span>' + esc(fcFlipped ? c.back : c.front) + '</span></button>'
          + '<div style="display:flex;justify-content:space-between;align-items:center;">'
          + '<span class="progress">Kartu ' + ((fcIdx % cards.length) + 1) + ' / ' + cards.length + '</span>'
          + '<div style="display:flex;gap:8px;"><button type="button" onclick="fcIdx=(fcIdx-1+' + cards.length + ')%' + cards.length + ';fcFlipped=false;render();">Sebelumnya</button>'
          + '<button type="button" class="primary" onclick="fcIdx=(fcIdx+1)%' + cards.length + ';fcFlipped=false;render();">Kartu Berikutnya</button></div></div>';
        return;
      }

      if (s.type === "matching") {
        const pairs = DATA.classroom.matchingPairs;
        const rightList = pairs.slice().reverse();
        stage.innerHTML = '<div><span class="badge">' + esc(s.badge) + '</span><h2>' + esc(s.title) + '</h2><p class="lead">Cocok: ' + matchedIds.length + ' / ' + pairs.length + '</p></div>'
          + '<div class="grid2">'
          + '<div style="display:flex;flex-direction:column;gap:8px;">' + pairs.map(function(p) {
            const done = matchedIds.indexOf(p.id) >= 0;
            const sel = matchLeft === p.id;
            return '<button type="button" class="option-btn' + (done ? ' correct' : sel ? ' primary' : '') + '" ' + (done ? 'disabled' : '') + ' onclick="matchLeft=\'' + esc(p.id) + '\';render();">' + (done ? '✓ ' : '') + esc(p.left) + '</button>';
          }).join("") + '</div>'
          + '<div style="display:flex;flex-direction:column;gap:8px;">' + rightList.map(function(p) {
            const done = matchedIds.indexOf(p.id) >= 0;
            return '<button type="button" class="option-btn' + (done ? ' correct' : '') + '" ' + (done || !matchLeft ? 'disabled' : '') + ' onclick="checkMatch(\'' + esc(p.id) + '\')">' + esc(p.right) + '</button>';
          }).join("") + '</div></div>'
          + '<div><button type="button" onclick="matchedIds=[];matchLeft=null;render();">Ulangi Permainan</button></div>';
        return;
      }

      if (s.type === "wordbuilder") {
        const items = DATA.classroom.wordBuilderItems;
        const item = items[wordIdx % items.length];
        const letters = scramble(item.word, wordIdx);
        const built = pickedLetters.map(function(i){ return letters[i]; }).join("");
        const status = built.length === item.word.length
          ? (built === item.word ? '<p style="color:#16A34A;font-weight:800;text-align:center;">Benar! Kata: ' + esc(item.word) + '</p>' : '<p style="color:#D97706;font-weight:700;text-align:center;">Coba susun kembali!</p>')
          : '';
        stage.innerHTML = '<div><span class="badge">' + esc(s.badge) + '</span><h2>' + esc(s.title) + '</h2><p class="lead">Petunjuk: <strong>' + esc(item.hint) + '</strong></p></div>'
          + '<div style="display:flex;flex-direction:column;gap:16px;">'
          + '<div class="letter-row">' + item.word.split("").map(function(_, i){ return '<div class="slot">' + esc(built[i] || "") + '</div>'; }).join("") + '</div>'
          + '<div class="letter-row">' + letters.map(function(ch, i){
            const used = pickedLetters.indexOf(i) >= 0;
            return '<button type="button" class="' + (used ? '' : 'primary') + '" style="width:48px;height:48px;padding:0;" ' + (used ? 'disabled' : '') + ' onclick="pickedLetters.push(' + i + ');render();">' + esc(ch) + '</button>';
          }).join("") + '</div>' + status + '</div>'
          + '<div style="display:flex;gap:8px;justify-content:center;"><button type="button" onclick="pickedLetters=[];render();">Ulangi</button><button type="button" class="primary" onclick="wordIdx=(wordIdx+1)%' + items.length + ';pickedLetters=[];render();">Kata Berikutnya</button></div>';
        return;
      }

      if (s.type === "quiz") {
        const qs = DATA.classroom.quizQuestions;
        const q = qs[quizIdx % qs.length];
        stage.innerHTML = '<div><span class="badge">' + esc(s.badge) + ' · Skor ' + quizScore + '/' + qs.length + '</span><h2>' + esc(q.question) + '</h2></div>'
          + '<div class="grid2">' + q.options.map(function(opt, idx) {
            let cls = "option-btn";
            if (quizSelected !== null) {
              if (idx === q.correctIndex) cls += " correct";
              else if (idx === quizSelected) cls += " wrong";
            }
            return '<button type="button" class="' + cls + '" ' + (quizSelected !== null ? 'disabled' : '') + ' onclick="answerQuiz(' + idx + ')">' + String.fromCharCode(65 + idx) + '. ' + esc(opt) + '</button>';
          }).join("") + '</div>'
          + (quizSelected !== null
            ? '<div class="box"><strong>' + (quizSelected === q.correctIndex ? 'Tepat sekali!' : 'Mari lihat pembahasannya:') + '</strong><p style="margin:6px 0 10px;">' + esc(q.explanation) + '</p><button type="button" class="primary" onclick="nextQuiz()">Soal Berikutnya</button></div>'
            : '<div style="font-size:13px;color:#64748b;">Pilih salah satu jawaban di atas bersama kelas.</div>');
        return;
      }

      if (s.type === "edu-game") {
        const challenges = DATA.eduGame.challenges;
        const memCards = DATA.eduGame.memoryCards;
        const modeSwitch = '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
          + '<button type="button" class="' + (gameMode === 'board' ? 'primary' : '') + '" onclick="gameMode=\'board\';render();">Petualangan Tangga Pintar</button>'
          + '<button type="button" class="' + (gameMode === 'memory' ? 'primary' : '') + '" onclick="gameMode=\'memory\';render();">Kartu Memori Pasangan</button></div>';

        if (gameMode === "board") {
          const trackHtml = Array.from({length: 8}, function(_, i) {
            const hasA = teamPos[0] === i, hasB = teamPos[1] === i;
            const label = i === 0 ? "MULAI" : (i === 7 ? "FINISH ★" : "POS " + i);
            return '<div style="border:2px solid ' + (i === 7 ? '#F5B82E' : '#cbd5e1') + ';border-radius:12px;padding:10px 6px;text-align:center;background:' + (i === 7 ? '#fef9c3' : '#f8fafc') + ';">'
              + '<div style="font-size:11px;font-weight:800;color:#102C58;">' + label + '</div>'
              + '<div style="margin-top:6px;min-height:24px;display:flex;justify-content:center;gap:4px;">'
              + (hasA ? '<span style="background:#2563EB;color:#fff;padding:2px 6px;border-radius:6px;font-size:11px;font-weight:800;">A</span>' : '')
              + (hasB ? '<span style="background:#D97706;color:#fff;padding:2px 6px;border-radius:6px;font-size:11px;font-weight:800;">B</span>' : '')
              + '</div></div>';
          }).join("");

          const ch = activeChallengeIdx !== null ? challenges[activeChallengeIdx % challenges.length] : null;
          const winner = teamPos[0] >= 7 ? "Tim A" : (teamPos[1] >= 7 ? "Tim B" : null);

          stage.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">'
            + '<div><span class="badge">' + esc(s.badge) + '</span><h2>Petualangan Tangga Pintar</h2></div>' + modeSwitch + '</div>'
            + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;">' + trackHtml + '</div>'
            + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;background:#eff6ff;padding:12px 16px;border-radius:12px;">'
            + '<div style="font-size:13px;font-weight:700;color:#102C58;">Tim A: Pos ' + teamPos[0] + ' (' + teamScore[0] + ' poin) &nbsp;|&nbsp; Tim B: Pos ' + teamPos[1] + ' (' + teamScore[1] + ' poin)</div>'
            + (winner
              ? '<div style="font-weight:800;color:#16A34A;">Selamat ' + winner + ' mencapai Bintang Kelas! <button type="button" class="primary" onclick="resetBoardGame()">Main Lagi</button></div>'
              : '<button type="button" class="accent" ' + (ch ? 'disabled' : '') + ' onclick="rollBoardDice()">Giliran Tim ' + (gameTurn === 0 ? 'A' : 'B') + ': Lempar Dadu</button>')
            + '</div>'
            + (ch
              ? '<div class="box"><div style="font-size:12px;font-weight:700;color:#2563EB;">Dadu: +' + pendingRoll + ' langkah · ' + esc(ch.sourceLabel) + '</div><p style="font-weight:800;margin:6px 0 10px;">' + esc(ch.prompt) + '</p>'
                + '<div class="grid2">' + ch.options.map(function(opt, idx) {
                  return '<button type="button" class="option-btn" onclick="answerBoardChallenge(' + idx + ')">' + String.fromCharCode(65 + idx) + '. ' + esc(opt) + '</button>';
                }).join("") + '</div></div>'
              : (gameFeedback ? '<div class="box" style="font-weight:700;color:#102C58;">' + esc(gameFeedback) + '</div>' : '<div style="font-size:13px;color:#64748b;">Klik tombol Lempar Dadu untuk memulai tantangan kelas!</div>'));
          return;
        }

        stage.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">'
          + '<div><span class="badge">' + esc(s.badge) + '</span><h2>Kartu Memori Pasangan (' + memMatched.length + '/4)</h2></div>' + modeSwitch + '</div>'
          + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">'
          + memCards.map(function(card, idx) {
            const isOpen = memFlipped.indexOf(idx) >= 0 || memMatched.indexOf(card.pairId) >= 0;
            const isDone = memMatched.indexOf(card.pairId) >= 0;
            return '<button type="button" style="min-height:110px;padding:12px;text-align:center;font-size:13px;background:' + (isDone ? '#f0fdf4' : isOpen ? '#eff6ff' : '#102C58') + ';color:' + (isDone ? '#166534' : isOpen ? '#102C58' : '#F5B82E') + ';border:2px solid ' + (isDone ? '#16A34A' : '#102C58') + ';" onclick="flipMemCard(' + idx + ')">'
              + (isOpen ? esc(card.text) : ('Kartu #' + (idx + 1))) + '</button>';
          }).join("") + '</div>'
          + '<div style="display:flex;justify-content:space-between;align-items:center;"><span class="progress">Langkah: ' + memMoves + '</span><button type="button" onclick="memFlipped=[];memMatched=[];memMoves=0;render();">Acak / Ulangi Memori</button></div>';
        return;
      }

      if (s.type === "lkpd-offline") {
        const lkpd = DATA.lkpd;
        stage.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">'
          + '<div><span class="badge">' + esc(s.badge) + '</span><h2>' + esc(lkpd.title) + '</h2><p class="lead">Siap dibagikan untuk belajar tanpa internet (luring).</p></div>'
          + '<button type="button" class="accent" onclick="window.print()">Cetak Ringkasan LKPD</button></div>'
          + '<div class="grid2">'
          + '<div class="box"><strong>Identitas &amp; Tujuan Siswa</strong><p style="font-size:13px;margin:6px 0;">Nama: ______________ · Kelas: ' + esc(lkpd.schoolLevel + ' ' + lkpd.grade) + '</p><p style="font-size:13px;margin:0;">' + esc(lkpd.learningObjective) + '</p></div>'
          + '<div class="box"><strong>Alat &amp; Bahan Luring</strong><p style="font-size:13px;margin:6px 0 0;">' + esc(lkpd.offlineMaterials) + '</p></div>'
          + '<div class="box"><strong>Aktivitas 1–2: Pemantik &amp; Eksplorasi</strong><p style="font-size:13px;margin:6px 0 0;">' + esc(lkpd.warmUpPrompt) + '</p></div>'
          + '<div class="box"><strong>Aktivitas 3–5: Latihan Luring</strong><p style="font-size:13px;margin:6px 0 0;">' + lkpd.matchingActivity.leftItems.length + ' soal tarik garis · ' + lkpd.wordPuzzles.length + ' tebak kata kunci · ' + lkpd.quizItems.length + ' soal pilihan ganda + refleksi BSAN.</p></div>'
          + '</div>';
        return;
      }

      stage.innerHTML = '<div><span class="badge">' + esc(s.badge) + '</span><h2>' + esc(s.title) + '</h2><p class="lead">Cek pemahaman kelas (anonim, ramah anak):</p></div>'
        + '<div style="display:flex;gap:12px;flex-wrap:wrap;">'
        + '<button type="button" class="primary" onclick="moodCounts.paham++;render();">Sudah Paham (' + moodCounts.paham + ')</button>'
        + '<button type="button" class="accent" onclick="moodCounts.latihan++;render();">Perlu Latihan Lagi (' + moodCounts.latihan + ')</button>'
        + '<button type="button" onclick="moodCounts.bantuan++;render();">Butuh Pendampingan (' + moodCounts.bantuan + ')</button>'
        + '</div>'
        + '<div class="grid2">'
        + '<div class="box"><strong>Alternatif Luring</strong><p style="font-size:14px;">' + esc(DATA.meta.offlineAlternative || 'Kartu kertas dan benda konkret sekitar kelas.') + '</p></div>'
        + '<div class="box"><strong>Inklusif & BSAN</strong><p style="font-size:14px;">' + esc(DATA.meta.inclusiveAdaptation || DATA.meta.bsanLink || 'Belajar aman, nyaman, dan setara untuk semua murid.') + '</p></div>'
        + '</div>';
    }

    function rollBoardDice() {
      pendingRoll = Math.floor(Math.random() * 3) + 1;
      activeChallengeIdx = Math.floor(Math.random() * DATA.eduGame.challenges.length);
      gameFeedback = "";
      render();
    }
    function answerBoardChallenge(idx) {
      const ch = DATA.eduGame.challenges[activeChallengeIdx % DATA.eduGame.challenges.length];
      const teamLabel = gameTurn === 0 ? "Tim A" : "Tim B";
      if (idx === ch.correctIndex) {
        teamPos[gameTurn] = Math.min(7, teamPos[gameTurn] + pendingRoll);
        teamScore[gameTurn] += 10;
        gameFeedback = "Hebat! " + teamLabel + " menjawab tepat dan maju +" + pendingRoll + " langkah ke Pos " + teamPos[gameTurn] + "!";
      } else {
        gameFeedback = "Hampir tepat untuk " + teamLabel + "! Petunjuk: " + ch.hint;
      }
      activeChallengeIdx = null;
      gameTurn = gameTurn === 0 ? 1 : 0;
      render();
    }
    function resetBoardGame() {
      teamPos = [0, 0]; teamScore = [0, 0]; gameTurn = 0; activeChallengeIdx = null; gameFeedback = "";
      render();
    }
    function flipMemCard(idx) {
      const cards = DATA.eduGame.memoryCards;
      if (memMatched.indexOf(cards[idx].pairId) >= 0 || memFlipped.indexOf(idx) >= 0) return;
      if (memFlipped.length === 2) memFlipped = [];
      memFlipped.push(idx);
      if (memFlipped.length === 2) {
        memMoves++;
        const a = cards[memFlipped[0]], b = cards[memFlipped[1]];
        if (a.pairId === b.pairId) {
          memMatched.push(a.pairId);
          memFlipped = [];
        }
      }
      render();
    }
    function checkMatch(rightId) {
      if (matchLeft === rightId) { matchedIds.push(rightId); matchLeft = null; }
      else { matchLeft = null; }
      render();
    }
    function answerQuiz(idx) {
      const q = DATA.classroom.quizQuestions[quizIdx % DATA.classroom.quizQuestions.length];
      quizSelected = idx;
      if (idx === q.correctIndex) quizScore++;
      render();
    }
    function nextQuiz() {
      const qs = DATA.classroom.quizQuestions;
      if (quizIdx + 1 < qs.length) { quizIdx++; quizSelected = null; }
      else { quizIdx = 0; quizSelected = null; quizScore = 0; }
      render();
    }
    function goNext() { if (slideIdx < DATA.slides.length - 1) { slideIdx++; render(); } }
    function goPrev() { if (slideIdx > 0) { slideIdx--; render(); } }

    document.getElementById("btn-prev").addEventListener("click", goPrev);
    document.getElementById("btn-next").addEventListener("click", goNext);
    document.getElementById("btn-fs").addEventListener("click", function() {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      else document.exitFullscreen && document.exitFullscreen();
    });
    document.getElementById("btn-rand").addEventListener("click", function() {
      const num = Math.floor(Math.random() * 28) + 1;
      document.getElementById("btn-rand").textContent = "Absen Terpilih: #" + num;
    });
    window.addEventListener("keydown", function(e) {
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
    });
    render();
  </script>
</body>
</html>`;
}
