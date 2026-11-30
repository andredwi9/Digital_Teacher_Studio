import assert from 'node:assert/strict';
import test from 'node:test';
import { createSampleIllustrativeProject } from '../data/sampleData';
import {
  buildCarouselSlidesFromArticle,
  countWords,
  evaluateArticleWordCount,
  formatArticleAsPlainText,
} from './articleUtils';

test('countWords and evaluateArticleWordCount classify ranges accurately', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('Satu dua   tiga\nempat'), 4);

  assert.equal(evaluateArticleWordCount('').status, 'kosong');
  assert.equal(evaluateArticleWordCount('kata '.repeat(120)).status, 'kurang');
  assert.equal(evaluateArticleWordCount('kata '.repeat(350)).status, 'ideal');
  assert.equal(evaluateArticleWordCount('kata '.repeat(500)).status, 'ideal');
  assert.equal(evaluateArticleWordCount('kata '.repeat(520)).status, 'berlebih');
});

test('buildCarouselSlidesFromArticle produces default 7-slide structure', () => {
  const sample = createSampleIllustrativeProject();
  const slides = buildCarouselSlidesFromArticle(sample.article, 'Ibu Ani · SDN 1 Gerung', true);

  assert.equal(slides.length, 7);
  assert.deepEqual(
    slides.map((s) => s.role),
    ['Judul', 'Masalah', 'Aksi 1', 'Aksi 2', 'Hasil', 'Refleksi', 'Penutup']
  );
  assert.equal(slides[0].title, sample.article.workingTitle);
  assert.equal(slides[0].footerNote, 'Ibu Ani · SDN 1 Gerung');

  const withoutClosing = buildCarouselSlidesFromArticle(sample.article, 'Ibu Ani', false);
  assert.equal(withoutClosing.length, 6);
});

test('formatArticleAsPlainText includes claim verification summary', () => {
  const sample = createSampleIllustrativeProject();
  const text = formatArticleAsPlainText(sample.article, {
    teacherName: 'Ibu Ani',
    schoolName: 'SDN 1 Gerung',
  });
  assert.ok(text.includes('DAFTAR VERIFIKASI KLAIM & BUKTI'));
  assert.ok(text.includes('Ibu Ani'));
});
