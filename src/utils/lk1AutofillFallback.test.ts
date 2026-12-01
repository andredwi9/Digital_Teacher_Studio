import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateLocalLk1Autofill,
  generateLocalTemplateBlocks,
  isDefaultOrEmptyTemplateBlocks,
  safeParseJsonResponse,
} from './lk1AutofillFallback';

test('safeParseJsonResponse handles non-JSON error pages like "The page could not be found" without throwing', async () => {
  const plain404 = new Response('The page could not be found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain' },
  });
  const res = await safeParseJsonResponse<{ error?: string }>(plain404);
  assert.equal(res.ok, false);
  assert.equal(res.status, 404);
  assert.equal(res.isJson, false);
  assert.equal(res.data, null);

  const html502 = new Response('<!DOCTYPE html><html><body>502 Bad Gateway</body></html>', {
    status: 502,
    headers: { 'Content-Type': 'text/html' },
  });
  const resHtml = await safeParseJsonResponse<{ error?: string }>(html502);
  assert.equal(resHtml.isJson, false);
  assert.equal(resHtml.data, null);

  const validJson = new Response(JSON.stringify({ classroomStrategy: 'Langkah 1' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
  const resOk = await safeParseJsonResponse<{ classroomStrategy?: string }>(validJson);
  assert.equal(resOk.ok, true);
  assert.equal(resOk.isJson, true);
  assert.equal(resOk.data?.classroomStrategy, 'Langkah 1');
});

test('generateLocalLk1Autofill produces tailored content for all 5 Bagian B fields', () => {
  const result = generateLocalLk1Autofill({
    title: 'Petualangan Membaca Cerita Sasak',
    schoolLevel: 'MI',
    grade: 3,
    focuses: ['Literasi', 'Karakter'],
    subjectTopic: 'Ide Pokok Cerita Rakyat',
    learningObjective: 'Murid mampu menemukan tokoh dan pesan moral cerita sederhana.',
    studentDifficulties: 'Murid masih bingung membedakan tokoh utama dan tokoh pendukung.',
    mediaType: 'Cerita Bergambar Kontekstual',
  });

  assert.ok(result.classroomStrategy.includes('Petualangan Membaca Cerita Sasak'));
  assert.ok(result.classroomStrategy.includes('MI Kelas 3'));
  assert.ok(result.offlineAlternative.includes('kartu kata'));
  assert.ok(result.inclusiveAdaptation.includes('tokoh utama'));
  assert.ok(result.pelitaLobarLink.includes('PELITA LOBAR'));
  assert.ok(result.bsanLink.includes('BSAN'));
});

test('isDefaultOrEmptyTemplateBlocks detects untouched defaults and preserves teacher edits', () => {
  assert.equal(
    isDefaultOrEmptyTemplateBlocks([
      { id: '1', section: 'Pemantik', heading: 'Pertanyaan Awal di Kelas', body: '', teacherNote: '' },
      { id: '2', section: 'Aktivitas Inti', heading: 'Eksplorasi Bersama Murid', body: '', teacherNote: '' },
    ]),
    true
  );

  assert.equal(
    isDefaultOrEmptyTemplateBlocks([
      {
        id: '1',
        section: 'Pemantik',
        heading: 'Kisah Putri Mandalika',
        body: 'Guru membacakan paragraf pembuka.',
        teacherNote: '',
      },
    ]),
    false
  );
});

test('generateLocalTemplateBlocks produces 4 LK1-aligned blocks for each templateName', () => {
  const baseMedia = {
    title: 'Cerita Rakyat Putri Mandalika',
    schoolLevel: 'SD' as const,
    grade: 3 as const,
    focuses: ['Literasi' as const, 'Karakter' as const],
    subjectTopic: 'Tokoh dan Pesan Moral Cerita Rakyat Sasak',
    learningObjective: 'Murid mampu mengidentifikasi tokoh utama dan pesan moral cerita.',
    studentDifficulties: 'Sebagian murid masih sulit menyimpulkan watak tokoh.',
    mediaType: 'Cerita Bergambar Kontekstual' as const,
    classroomStrategy: 'Membaca terbimbing bersama di layar PID.',
    offlineAlternative: 'Kartu tokoh cetak dan buku cerita rakyat.',
    inclusiveAdaptation: 'Huruf besar dan pembacaan lantang.',
    pelitaLobarLink: 'Mengangkat cerita rakyat Lombok Barat.',
    bsanLink: 'Suasana diskusi santun tanpa mengejek.',
  };

  for (const tpl of ['Aktivitas Terbimbing', 'Eksplorasi PID', 'Kartu Belajar'] as const) {
    const blocks = generateLocalTemplateBlocks({ ...baseMedia, templateName: tpl });
    assert.equal(blocks.length, 4);
    assert.ok(blocks.some((b) => b.body.includes('Tokoh dan Pesan Moral')));
    assert.ok(blocks.every((b) => b.heading.trim().length > 0 && b.body.trim().length > 0 && b.teacherNote.trim().length > 0));
  }
});

