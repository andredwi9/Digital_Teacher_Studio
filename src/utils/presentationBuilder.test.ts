import test from 'node:test';
import assert from 'node:assert/strict';
import { createSampleIllustrativeProject } from '../data/sampleData';
import { deriveClassroomDataFromMedia } from './classroomSync';
import {
  buildInteractivePresentationDeck,
  exportInteractivePresentationHtml,
} from './presentationBuilder';

test('buildInteractivePresentationDeck merges Learning Media Studio and Interactive Classroom into playable slide deck', () => {
  const project = createSampleIllustrativeProject();
  const synced = deriveClassroomDataFromMedia(project.learningMedia);
  synced.flashcards.push({
    id: 'teacher-custom-1',
    front: 'Kue Serabi Lombok',
    back: 'Contoh jajanan lokal untuk belajar pecahan 1/2 dan 1/4.',
    category: 'Buatan Guru',
  });
  project.interactiveClassroom = synced;

  const deck = buildInteractivePresentationDeck(project);

  assert.equal(deck.mediaTitle, project.learningMedia.title);
  assert.equal(deck.grade, 4);
  assert.ok(deck.slides.length >= 9);
  assert.equal(deck.slides[0].type, 'cover');
  assert.ok(deck.slides.some((s) => s.type === 'visual-lab'));
  assert.ok(deck.slides.some((s) => s.type === 'flashcards'));
  assert.ok(deck.slides.some((s) => s.type === 'matching'));
  assert.ok(deck.slides.some((s) => s.type === 'wordbuilder'));
  assert.ok(deck.slides.some((s) => s.type === 'quiz'));
  assert.ok(deck.slides.some((s) => s.type === 'edu-game'));
  assert.ok(deck.slides.some((s) => s.type === 'lkpd-offline'));
  assert.equal(deck.slides[deck.slides.length - 1].type, 'closing');
  assert.ok(deck.classroom.flashcards.some((c) => c.id === 'teacher-custom-1'));
});

test('buildInteractivePresentationDeck automatically includes Mini App slide when HTML exists in LK 1', () => {
  const project = createSampleIllustrativeProject();
  project.learningMedia.aiPastedResult =
    '<!DOCTYPE html><html><body><h1>Mini App Pecahan</h1></body></html>';

  const deck = buildInteractivePresentationDeck(project);
  assert.ok(deck.miniAppHtml?.includes('Mini App Pecahan'));
  assert.ok(deck.slides.some((s) => s.type === 'miniapp'));
});

test('exportInteractivePresentationHtml creates standalone escaped offline HTML with enabled slides only', () => {
  const project = createSampleIllustrativeProject();
  project.learningMedia.title = 'Belajar <Pecahan> & "Literasi"';
  const deck = buildInteractivePresentationDeck(project);

  const html = exportInteractivePresentationHtml(deck, 'bright-pid', [
    'pres-cover',
    'pres-edugame',
    'pres-lkpd',
    'pres-quiz',
    'pres-closing',
  ]);

  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('Belajar &lt;Pecahan&gt; &amp; &quot;Literasi&quot;'));
  assert.ok(!html.includes('<Pecahan>'));
  assert.ok(html.includes('"pres-quiz"'));
  assert.ok(html.includes('"pres-edugame"'));
  assert.ok(html.includes('"pres-lkpd"'));
  assert.ok(!html.includes('"pres-wordbuilder"'));
  assert.ok(html.includes('ArrowRight'));
  assert.ok(html.includes('rollBoardDice'));
});
