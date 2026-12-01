import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlankProject, createSampleIllustrativeProject } from '../data/sampleData';
import {
  buildCarouselPrompt,
  generateLocalCarouselSlides,
  parseCarouselAiOutputToSlides,
} from './carouselGenerator';

test('buildCarouselPrompt embeds LK 1 and LK 3 content with anti-fabrication rules', () => {
  const project = createBlankProject({
    name: 'Cerita Rakyat Putri Mandalika',
    teacherName: 'Ibu Baiq Sari',
    schoolName: 'SDN 2 Gerung',
  });
  project.learningMedia.subjectTopic = 'Tokoh dan Pesan Moral Cerita Rakyat Sasak';
  project.learningMedia.studentDifficulties = 'Murid bingung membedakan tokoh utama dan wataknya.';
  project.learningMedia.classroomStrategy = 'Membaca terbimbing bersama di PID lalu bermain peran.';

  const prompt = buildCarouselPrompt(project, {
    slideCount: 6,
    sourceMode: 'media',
    customBrief: 'Soroti keterlibatan murid secara santun',
  });

  assert.ok(prompt.includes('Cerita Rakyat Putri Mandalika'));
  assert.ok(prompt.includes('Tokoh dan Pesan Moral Cerita Rakyat Sasak'));
  assert.ok(prompt.includes('Ibu Baiq Sari'));
  assert.ok(prompt.includes('ANTI-FABRIKASI'));
  assert.ok(prompt.includes('tepat 6 halaman'));
  assert.ok(prompt.includes('Soroti keterlibatan murid secara santun'));
});

test('generateLocalCarouselSlides creates exact 5, 6, or 7 slides aligned with project notes', () => {
  const project = createSampleIllustrativeProject();

  for (const count of [5, 6, 7] as const) {
    const slides = generateLocalCarouselSlides(project, {
      slideCount: count,
      sourceMode: 'auto',
    });
    assert.equal(slides.length, count);
    assert.equal(slides[0].role, 'Judul');
    assert.equal(slides[slides.length - 1].role, 'Penutup');
    for (const s of slides) {
      assert.ok(s.title.trim().length > 0);
      assert.ok(s.body.trim().length > 0);
      assert.ok(s.footerNote.trim().length > 0);
    }
  }
});

test('parseCarouselAiOutputToSlides parses both JSON code blocks and numbered slide text', () => {
  const project = createSampleIllustrativeProject();

  const jsonOutput = `\`\`\`json
  {
    "slides": [
      { "role": "Judul", "title": "Membaca Cerita Rakyat", "body": "Praktik baik literasi kelas 3 SD.", "footerNote": "Guru SD" },
      { "role": "Masalah", "title": "Tantangan Memahami Tokoh", "body": "Murid butuh bantuan peta cerita visual." },
      { "role": "Aksi 1", "title": "Baca Bersama di PID", "body": "Menandai tokoh utama di papan interaktif." },
      { "role": "Hasil", "title": "Murid Lebih Aktif", "body": "Murid mampu menceritakan kembali alur cerita." },
      { "role": "Penutup", "title": "Ayo Terapkan", "body": "Bisa dipakai daring maupun luring." }
    ]
  }
  \`\`\``;

  const fromJson = parseCarouselAiOutputToSlides(jsonOutput, project);
  assert.equal(fromJson.length, 5);
  assert.equal(fromJson[0].title, 'Membaca Cerita Rakyat');
  assert.equal(fromJson[2].role, 'Aksi 1');
  assert.equal(fromJson[4].textAlign, 'center');

  const numberedOutput = `
Slide 1: Judul
Judul: Belajar Pecahan Kontekstual
Isi: Mengenal pecahan lewat kue tradisional di kelas 4 SD.

Slide 2: Masalah
Judul: Angka Abstrak Sulit Dipahami
Isi: Murid sering tertukar antara 1/2 dan 1/4.

Slide 3: Aksi 1
Judul: Simulasi Visual di PID
Isi: Murid menggeser potongan gambar pecahan bersama-sama.

Slide 4: Aksi 2
Judul: Alternatif Kertas Lipat Luring
Isi: Kelas tetap berjalan saat tanpa internet memakai kertas lipat.

Slide 5: Penutup
Judul: Praktik Baik Siap Dibagikan
Isi: Mari adaptasi media ini di sekolah masing-masing.
  `;

  const fromText = parseCarouselAiOutputToSlides(numberedOutput, project);
  assert.equal(fromText.length, 5);
  assert.equal(fromText[0].title, 'Belajar Pecahan Kontekstual');
  assert.equal(fromText[3].role, 'Aksi 2');
});
