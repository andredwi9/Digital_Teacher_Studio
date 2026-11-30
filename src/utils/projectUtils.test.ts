import assert from 'node:assert/strict';
import test from 'node:test';
import { createSampleIllustrativeProject } from '../data/sampleData';
import {
  calculateProjectProgress,
  generateWordScrambleLetters,
  parseBackupJson,
  validateExternalUrl,
} from './projectUtils';

test('validateExternalUrl checks format without falsely claiming published', () => {
  const empty = validateExternalUrl('');
  assert.equal(empty.isValidFormat, false);

  const invalid = validateExternalUrl('sites.google.com/tanpa-https');
  assert.equal(invalid.isValidFormat, false);

  const googleSite = validateExternalUrl('https://sites.google.com/view/guru-lobar');
  assert.equal(googleSite.isValidFormat, true);
  assert.equal(googleSite.isGoogleSites, true);
  assert.ok(googleSite.message.includes('manual'));
});

test('calculateProjectProgress returns bounded percentages across 5 tracks', () => {
  const sample = createSampleIllustrativeProject();
  const progress = calculateProjectProgress(sample);

  assert.equal(progress.totalModules, 5);
  assert.ok(progress.overallPercent >= 0 && progress.overallPercent <= 100);
  assert.equal(progress.modules.length, 5);
});

test('parseBackupJson validates valid payloads and rejects malformed input', () => {
  const sample = createSampleIllustrativeProject();
  const validJson = JSON.stringify({
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    source: 'Digital Teacher Studio',
    projects: [sample],
  });

  const okResult = parseBackupJson(validJson);
  assert.equal(okResult.ok, true);
  if (okResult.ok) {
    assert.equal(okResult.projects.length, 1);
    assert.equal(okResult.projects[0].id, sample.id);
  }

  const badResult = parseBackupJson('{invalid');
  assert.equal(badResult.ok, false);

  const emptyProjects = parseBackupJson(JSON.stringify({ projects: [] }));
  assert.equal(emptyProjects.ok, false);
});

test('generateWordScrambleLetters preserves exact letter multiset', () => {
  const word = 'PECAHAN';
  const scrambled = generateWordScrambleLetters(word, 2);
  assert.equal(scrambled.length, word.length);
  assert.deepEqual([...scrambled].sort(), word.split('').sort());
  assert.notEqual(scrambled.join(''), word);
});
