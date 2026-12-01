import test from 'node:test';
import assert from 'node:assert/strict';
import { createSampleIllustrativeProject } from '../data/sampleData';
import { buildInteractivePresentationDeck } from './presentationBuilder';
import {
  buildEduGameChallenges,
  buildMemoryGameCards,
  buildStudentLkpdFromDeck,
  exportLkpdPrintableHtml,
} from './lkpdBuilder';

test('buildEduGameChallenges and buildMemoryGameCards derive lesson-specific interactive game data', () => {
  const project = createSampleIllustrativeProject();
  const deck = buildInteractivePresentationDeck(project);

  const challenges = buildEduGameChallenges(deck);
  assert.ok(challenges.length >= 4);
  for (const ch of challenges) {
    assert.ok(ch.prompt.length > 0);
    assert.ok(ch.options.length >= 2);
    assert.ok(ch.correctIndex >= 0 && ch.correctIndex < ch.options.length);
  }

  const memoryCards = buildMemoryGameCards(deck);
  assert.equal(memoryCards.length, 8);
  const uniquePairIds = new Set(memoryCards.map((c) => c.pairId));
  assert.equal(uniquePairIds.size, 4);
});

test('buildStudentLkpdFromDeck generates structured offline student worksheet with zero PII', () => {
  const project = createSampleIllustrativeProject();
  const deck = buildInteractivePresentationDeck(project);
  const lkpd = buildStudentLkpdFromDeck(deck, 'Kerjakan berkelompok 3 orang secara bergantian.');

  assert.ok(lkpd.title.includes(project.learningMedia.title));
  assert.equal(lkpd.grade, 4);
  assert.ok(lkpd.explorationSteps.length >= 3);
  assert.ok(lkpd.matchingActivity.leftItems.length >= 4);
  assert.equal(
    lkpd.matchingActivity.leftItems.length,
    lkpd.matchingActivity.rightItems.length
  );
  assert.ok(lkpd.wordPuzzles.length >= 4);
  assert.ok(lkpd.quizItems.length >= 3);
  assert.equal(lkpd.customTeacherNote, 'Kerjakan berkelompok 3 orang secara bergantian.');
});

test('exportLkpdPrintableHtml escapes HTML safely and respects includeAnswerKey toggle', () => {
  const project = createSampleIllustrativeProject();
  project.learningMedia.title = 'LKPD <Pecahan> & "Luring"';
  const deck = buildInteractivePresentationDeck(project);
  const lkpd = buildStudentLkpdFromDeck(deck);

  const studentOnlyHtml = exportLkpdPrintableHtml(lkpd, { includeAnswerKey: false });
  assert.ok(studentOnlyHtml.startsWith('<!DOCTYPE html>'));
  assert.ok(studentOnlyHtml.includes('LKPD &lt;Pecahan&gt; &amp; &quot;Luring&quot;'));
  assert.ok(!studentOnlyHtml.includes('<Pecahan>'));
  assert.ok(!studentOnlyHtml.includes('Lampiran Khusus Guru'));
  assert.ok(studentOnlyHtml.includes('window.print()'));

  const withKeyHtml = exportLkpdPrintableHtml(lkpd, { includeAnswerKey: true });
  assert.ok(withKeyHtml.includes('Lampiran Khusus Guru'));
  assert.ok(withKeyHtml.includes('Kunci Aktivitas Tarik Garis'));
});

test('Literasi LK 1 syncs custom template blocks into EduGame and generates non-fraction visual box in LKPD', async () => {
  const { createBlankProject } = await import('../data/sampleData');
  const { generateLocalTemplateBlocks } = await import('./lk1AutofillFallback');

  const project = createBlankProject({
    name: 'Cerita Rakyat Putri Mandalika',
    teacherName: 'Ibu Baiq Sari',
    schoolName: 'SDN 2 Gerung',
  });
  project.learningMedia.schoolLevel = 'SD';
  project.learningMedia.grade = 3;
  project.learningMedia.focuses = ['Literasi', 'Karakter'];
  project.learningMedia.subjectTopic = 'Tokoh dan Pesan Moral Cerita Rakyat Sasak';
  project.learningMedia.learningObjective = 'Murid mampu mengidentifikasi tokoh utama dan pesan moral cerita rakyat Sasak.';
  project.learningMedia.studentDifficulties = 'Sebagian murid belum terbiasa menyimpulkan watak tokoh.';
  project.learningMedia.mediaType = 'Cerita Bergambar Kontekstual';
  project.learningMedia.templateBlocks = generateLocalTemplateBlocks(project.learningMedia);

  const deck = buildInteractivePresentationDeck(project);
  const challenges = buildEduGameChallenges(deck);
  const lkpd = buildStudentLkpdFromDeck(deck);

  assert.ok(challenges.some((c) => c.prompt.includes('Tokoh dan Pesan Moral') || c.prompt.includes('Putri Mandalika')));
  assert.equal(lkpd.fractionPractice, undefined);
  assert.ok(lkpd.literacyVisualPrompt && lkpd.literacyVisualPrompt.includes('Tokoh dan Pesan Moral'));
  assert.equal(lkpd.explorationSteps.length, 4);

  const html = exportLkpdPrintableHtml(lkpd, { includeAnswerKey: false });
  assert.ok(html.includes('Kotak Gambar / Peta Konsep Luring'));
  assert.ok(!html.includes('Latihan Visual Arsiran'));
});

