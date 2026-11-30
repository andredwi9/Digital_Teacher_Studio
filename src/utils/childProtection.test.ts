import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateChildProtection,
  scanContentForChildProtection,
} from './childProtection';
import type { ChildProtectionChecklist } from '../types/studio';

const baseChecklist: ChildProtectionChecklist = {
  noPersonalStudentData: true,
  photoVideoConsentObtained: true,
  noSensitiveInfo: true,
  visualAppropriatenessChecked: true,
  claimsAccuracyVerified: true,
  responsibleAiUsageChecked: true,
  humanFinalConfirmation: true,
  confirmedByName: 'Ibu Sari',
  confirmedAt: '2026-11-30T00:00:00.000Z',
};

test('detects student phone numbers, NISN, email, and full names', () => {
  const sample =
    'Murid bernama Ahmad Fauzi memiliki NISN 0098123456 dan kontak 081234567890 serta email ahmad@example.com.';
  const alerts = scanContentForChildProtection(sample);
  const ids = alerts.map((a) => a.id);

  assert.ok(ids.includes('phone-detected'));
  assert.ok(ids.includes('email-detected'));
  assert.ok(ids.includes('id-number-detected'));
  assert.ok(ids.includes('student-name-detected'));
});

test('warns on percentage claims and unedited AI placeholders', () => {
  const sample =
    'Hasil meningkat 85% berdasarkan [isi nama sekolah] setelah pembelajaran dilakukan.';
  const alerts = scanContentForChildProtection(sample);
  const ids = alerts.map((a) => a.id);

  assert.ok(ids.includes('claims-accuracy-reminder'));
  assert.ok(ids.includes('ai-placeholder-detected'));
});

test('requires human confirmation and teacher name before publication readiness', () => {
  const safeText = 'Murid kelas 4 belajar membandingkan pecahan menggunakan kartu kertas.';

  const ready = evaluateChildProtection(safeText, baseChecklist);
  assert.equal(ready.alerts.length, 0);
  assert.equal(ready.isChecklistComplete, true);
  assert.equal(ready.isReadyForPublication, true);

  const notConfirmed = evaluateChildProtection(safeText, {
    ...baseChecklist,
    humanFinalConfirmation: false,
  });
  assert.equal(notConfirmed.isReadyForPublication, false);

  const missingName = evaluateChildProtection(safeText, {
    ...baseChecklist,
    confirmedByName: '',
  });
  assert.equal(missingName.isReadyForPublication, false);
});
