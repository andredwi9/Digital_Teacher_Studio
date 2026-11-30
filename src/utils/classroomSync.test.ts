import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlankProject, createSampleIllustrativeProject } from '../data/sampleData';
import {
  computeLearningMediaSignature,
  deriveClassroomDataFromMedia,
  isClassroomOutOfSync,
  mergeAiClassroomPayload,
  recommendClassroomTool,
} from './classroomSync';

test('deriveClassroomDataFromMedia reflects custom LK 1 topic across flashcards, matching, word builder, and quiz', () => {
  const project = createBlankProject({
    name: 'Ekosistem Sawah Lombok',
    teacherName: 'Ibu Rina',
    schoolName: 'SDN 1 Gerung',
  });
  project.learningMedia.title = 'Rantai Makanan di Sawah Lombok Barat';
  project.learningMedia.schoolLevel = 'SD';
  project.learningMedia.grade = 5;
  project.learningMedia.focuses = ['Literasi', 'Karakter'];
  project.learningMedia.subjectTopic = 'Produsen, Konsumen, dan Pengurai pada Ekosistem Sawah';
  project.learningMedia.learningObjective =
    'Murid mampu menjelaskan peran padi, tikus, ular, dan pengurai dalam menjaga keseimbangan ekosistem sawah.';
  project.learningMedia.studentDifficulties =
    'Murid masih tertukar membedakan konsumen tingkat satu dan konsumen tingkat dua.';
  project.learningMedia.mediaType = 'Kartu Baca & Flashcard Digital';
  project.learningMedia.classroomStrategy = 'Apersepsi 5 menit, eksplorasi kartu di PID 15 menit, refleksi 5 menit.';
  project.learningMedia.offlineAlternative = 'Kartu bergambar kertas lipat tentang sawah.';

  const synced = deriveClassroomDataFromMedia(project.learningMedia);

  assert.equal(synced.syncSource, 'lk1-local');
  assert.equal(synced.recommendedTool, 'flashcards');
  assert.equal(synced.timerDefaultMinutes, 5);
  assert.ok(synced.flashcards.some((c) => c.front.includes('Rantai Makanan')));
  assert.ok(synced.matchingPairs.some((m) => m.left.includes('Produsen')));
  assert.ok(synced.wordBuilderItems.some((w) => w.word === 'PRODUSEN' || w.word === 'KONSUMEN' || w.word === 'EKOSISTEM'));
  assert.ok(synced.quizQuestions[0].question.includes('Rantai Makanan'));
  assert.equal(isClassroomOutOfSync(project.learningMedia, synced), false);
});

test('isClassroomOutOfSync detects edits made in Learning Media Studio', () => {
  const sample = createSampleIllustrativeProject();
  const initialSynced = deriveClassroomDataFromMedia(sample.learningMedia);
  assert.equal(isClassroomOutOfSync(sample.learningMedia, initialSynced), false);

  const editedMedia = {
    ...sample.learningMedia,
    subjectTopic: 'Penjumlahan Pecahan Berpenyebut Sama 2/5 dan 1/5',
  };
  assert.notEqual(
    computeLearningMediaSignature(sample.learningMedia),
    computeLearningMediaSignature(editedMedia)
  );
  assert.equal(isClassroomOutOfSync(editedMedia, initialSynced), true);

  const updated = deriveClassroomDataFromMedia(editedMedia);
  assert.equal(updated.fractionPreset.numA, 2);
  assert.equal(updated.fractionPreset.denA, 5);
  assert.equal(updated.fractionPreset.numB, 1);
  assert.equal(updated.fractionPreset.denB, 5);
});

test('recommendClassroomTool maps media type and topic intelligently', () => {
  const sample = createSampleIllustrativeProject();
  assert.equal(recommendClassroomTool(sample.learningMedia), 'fractions');

  const shapeMedia = {
    ...sample.learningMedia,
    title: 'Mengenal Segitiga dan Persegi Panjang',
    subjectTopic: 'Sifat Bangun Datar Kelas 3',
    mediaType: 'Simulasi Visual Numerasi' as const,
  };
  assert.equal(recommendClassroomTool(shapeMedia), 'shapes');

  const quizMedia = {
    ...sample.learningMedia,
    mediaType: 'Kuis Formatif Digital' as const,
  };
  assert.equal(recommendClassroomTool(quizMedia), 'quiz');
});

test('mergeAiClassroomPayload sanitizes word builder words and preserves valid AI classroom pack', () => {
  const sample = createSampleIllustrativeProject();
  const merged = mergeAiClassroomPayload(sample.learningMedia, {
    whiteboardPrompt: 'Bandingkan 1/2 dan 1/4 potongan kue serabi bersama kelompokmu.',
    countingContext: 'Hitung jumlah potongan jajanan tradisional di nampan kelas.',
    fractionContext: 'Gunakan kue serabi Lombok untuk melihat perbandingan 1/2 dan 1/4.',
    flashcards: [
      { front: 'Pembilang', back: 'Angka di bagian atas pecahan.', category: 'Numerasi' },
      { front: 'Penyebut', back: 'Jumlah seluruh potongan sama besar.', category: 'Numerasi' },
      { front: 'Pecahan Senilai', back: 'Dua pecahan dengan ukuran bagian yang sama.', category: 'Numerasi' },
    ],
    matchingPairs: [
      { left: '1/2', right: 'Satu dari dua bagian sama besar' },
      { left: '1/4', right: 'Satu dari empat bagian sama besar' },
      { left: '2/4', right: 'Senilai dengan 1/2' },
    ],
    wordBuilderItems: [
      { word: 'serabi!', hint: 'Kue tradisional untuk contoh membagi pecahan.' },
      { word: 'penyebut', hint: 'Bilangan di bagian bawah pecahan.' },
      { word: 'pembilang', hint: 'Bilangan di bagian atas pecahan.' },
    ],
    quizQuestions: [
      {
        question: 'Jika 1 kue serabi dibagi 4 sama besar dan diambil 1 potong, nilainya adalah…',
        options: ['1/4', '1/2', '3/4', '4/1'],
        correctIndex: 0,
        explanation: 'Satu dari empat bagian sama besar adalah 1/4.',
      },
      {
        question: 'Pecahan yang senilai dengan 1/2 adalah…',
        options: ['1/3', '2/4', '1/5', '3/4'],
        correctIndex: 1,
        explanation: '2/4 memiliki ukuran bagian yang sama dengan 1/2.',
      },
    ],
  });

  assert.equal(merged.syncSource, 'lk1-ai');
  assert.equal(merged.wordBuilderItems[0].word, 'SERABI');
  assert.equal(merged.flashcards.length, 3);
  assert.equal(merged.quizQuestions.length, 2);
  assert.equal(isClassroomOutOfSync(sample.learningMedia, merged), false);
});
