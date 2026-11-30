import assert from 'node:assert/strict';
import test from 'node:test';
import { createSampleIllustrativeProject } from '../data/sampleData';
import { buildArticlePrompt, buildRtcfMediaPrompt } from './prompts';

test('buildRtcfMediaPrompt includes all R-T-C-F sections and LK 1 fields', () => {
  const project = createSampleIllustrativeProject();
  const prompt = buildRtcfMediaPrompt(project.learningMedia);

  assert.ok(prompt.includes('1. ROLE'));
  assert.ok(prompt.includes('2. TASK'));
  assert.ok(prompt.includes('3. CONTEXT'));
  assert.ok(prompt.includes('4. FORMAT'));
  assert.ok(prompt.includes('SD Kelas 4'));
  assert.ok(prompt.includes('PELITA LOBAR'));
  assert.ok(prompt.includes('BSAN'));
  assert.ok(prompt.includes('Alternatif Pembelajaran Luring'));
  assert.ok(prompt.includes('Penyesuaian Pembelajaran Inklusif'));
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
