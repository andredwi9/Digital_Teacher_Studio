import assert from 'node:assert/strict';
import test from 'node:test';
import { createSampleIllustrativeProject } from '../data/sampleData';
import {
  buildArticlePrompt,
  buildRtcfMediaPrompt,
  extractHtmlMiniAppCode,
} from './prompts';

test('buildRtcfMediaPrompt defaults to Mini App Gemini Canvas / ChatGPT mode with all LK 1 fields', () => {
  const project = createSampleIllustrativeProject();
  const prompt = buildRtcfMediaPrompt(project.learningMedia);

  assert.ok(prompt.includes('1. ROLE'));
  assert.ok(prompt.includes('2. TASK'));
  assert.ok(prompt.includes('3. CONTEXT'));
  assert.ok(prompt.includes('4. FORMAT'));
  assert.ok(prompt.includes('Gemini Canvas'));
  assert.ok(prompt.includes('ChatGPT Canvas'));
  assert.ok(prompt.includes('<!DOCTYPE html>'));
  assert.ok(prompt.includes('SD Kelas 4'));
  assert.ok(prompt.includes('PELITA LOBAR'));
  assert.ok(prompt.includes('BSAN'));
  assert.ok(prompt.includes('Alternatif Pembelajaran Luring'));
  assert.ok(prompt.includes('Penyesuaian Pembelajaran Inklusif'));
});

test('buildRtcfMediaPrompt supports lesson-draft text mode as secondary option', () => {
  const project = createSampleIllustrativeProject();
  const prompt = buildRtcfMediaPrompt(project.learningMedia, 'lesson-draft');
  assert.ok(prompt.includes('DRAF KONTEN MEDIA PEMBELAJARAN'));
  assert.ok(prompt.includes('3 aktivitas interaktif'));
});

test('extractHtmlMiniAppCode extracts raw or fenced HTML mini apps safely', () => {
  const fenced = 'Berikut mini app Anda:\n```html\n<!DOCTYPE html><html><body><h1>Halo</h1></body></html>\n```';
  const extracted = extractHtmlMiniAppCode(fenced);
  assert.equal(extracted, '<!DOCTYPE html><html><body><h1>Halo</h1></body></html>');

  assert.equal(extractHtmlMiniAppCode('Ini hanya teks catatan biasa tanpa HTML.'), null);
});

test('buildArticlePrompt enforces anti-fabrication and 300-500 word target', () => {
  const project = createSampleIllustrativeProject();
  const prompt = buildArticlePrompt(project.article, {
    teacherName: 'Pak Budi',
    schoolName: 'MI Negeri Lombok Barat',
  });

  assert.ok(prompt.includes('300 hingga 500 kata'));
  assert.ok(prompt.includes('DILARANG KERAS mengarang angka statistik'));
  assert.ok(prompt.includes('Pak Budi'));
  assert.ok(prompt.includes('MI Negeri Lombok Barat'));
  assert.ok(prompt.includes(project.article.workingTitle));
});
