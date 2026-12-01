import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonResponse<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate) as T;
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isAuthOrQuota =
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('429') ||
        msg.includes('NOT_FOUND');
      if (isAuthOrQuota || attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 900 * attempt));
    }
  }
  throw lastError;
}

const GEMINI_TEXT_MODEL_CHAIN: Array<{
  model: string;
  thinkingLevel: ThinkingLevel;
}> = [
  { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
  { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
];

async function generateJsonWithModelFallback(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction?: string;
    responseSchema: Record<string, unknown>;
  }
) {
  let lastError: unknown;
  for (let i = 0; i < GEMINI_TEXT_MODEL_CHAIN.length; i++) {
    const candidate = GEMINI_TEXT_MODEL_CHAIN[i];
    try {
      return await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: candidate.model,
          contents: params.contents,
          config: {
            ...(params.systemInstruction
              ? { systemInstruction: params.systemInstruction }
              : {}),
            thinkingConfig: { thinkingLevel: candidate.thinkingLevel },
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
          },
        })
      );
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isQuotaExceeded =
        msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429');
      const hasNextModel = i < GEMINI_TEXT_MODEL_CHAIN.length - 1;
      if (isQuotaExceeded && hasNextModel) {
        console.warn(
          `[Gemini] Quota reached on ${candidate.model}; retrying with ${GEMINI_TEXT_MODEL_CHAIN[i + 1].model}.`
        );
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function handleGeminiRouteError(
  route: string,
  err: unknown,
  res: express.Response,
  defaultMessage: string
) {
  const message = err instanceof Error ? err.message : defaultMessage;
  const isAuth =
    message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED');
  const isQuota =
    message.includes('RESOURCE_EXHAUSTED') || message.includes('429');
  const status = isAuth ? 403 : isQuota ? 429 : 500;

  if (isQuota) {
    console.warn(`[${route}] Gemini quota reached (429 RESOURCE_EXHAUSTED).`);
  } else {
    console.error(`[${route}] Error:`, message);
  }

  return res.status(status).json({
    error: isAuth
      ? 'Kunci API Gemini tidak valid atau tidak memiliki izin. Periksa panel Settings > Secrets.'
      : isQuota
      ? 'Kuota harian gratis Gemini API sedang penuh. Anda dapat mengganti kunci API berbayar di Settings > Secrets, atau tetap melanjutkan dengan mode cerdas luring.'
      : defaultMessage,
  });
}

interface Lk1AutofillRequest {
  title?: string;
  schoolLevel?: string;
  grade?: number;
  focuses?: string[];
  subjectTopic?: string;
  learningObjective?: string;
  studentDifficulties?: string;
  mediaType?: string;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/lk1-autofill', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Lk1AutofillRequest;
      const title = String(body.title ?? '').trim();
      const subjectTopic = String(body.subjectTopic ?? '').trim();
      const learningObjective = String(body.learningObjective ?? '').trim();
      const studentDifficulties = String(body.studentDifficulties ?? '').trim();
      const schoolLevel = String(body.schoolLevel ?? 'SD').trim();
      const grade = Number(body.grade) || 4;
      const focuses = Array.isArray(body.focuses) && body.focuses.length > 0
        ? body.focuses.map(String).join(', ')
        : 'Literasi, Numerasi';
      const mediaType = String(body.mediaType ?? 'Slide Interaktif PID').trim();

      if (!title && !subjectTopic && !learningObjective) {
        return res.status(400).json({
          error:
            'Isi minimal Judul Media, Topik Materi, atau Tujuan Pembelajaran terlebih dahulu sebelum mengisi otomatis dengan AI.',
        });
      }

      const ai = createGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Kunci API Gemini belum tersedia di server. Periksa pengaturan GEMINI_API_KEY pada panel Settings > Secrets.',
        });
      }

      const prompt = [
        'Anda adalah spesialis teknologi pendidikan SD/MI dan fasilitator pelatihan Komdigi × INOVASI Kabupaten Lombok Barat.',
        'Berdasarkan informasi awal Lembar Kerja 1 (LK 1) guru berikut, susun rekomendasi isi yang konkret, praktis, kontekstual dengan kehidupan sehari-hari murid SD/MI di Kabupaten Lombok Barat, ramah anak, dan siap disunting guru untuk 5 kolom berikut:',
        '1. classroomStrategy: Strategi Penggunaan Media di Kelas (termasuk langkah apersepsi, eksplorasi aktif di Papan Interaktif Digital / PID, diskusi murid, dan refleksi singkat dengan estimasi menit).',
        '2. offlineAlternative: Alternatif Pembelajaran Luring yang nyata dan mudah disiapkan guru saat listrik padam atau tanpa koneksi internet.',
        '3. inclusiveAdaptation: Penyesuaian Pembelajaran Inklusif untuk keragaman kemampuan belajar, keterbacaan visual, bahasa, dan pendampingan murid SD/MI.',
        '4. pelitaLobarLink: Kaitan dengan program PELITA LOBAR (Penguatan Literasi, Numerasi, dan konteks lokal Kabupaten Lombok Barat).',
        '5. bsanLink: Kaitan dengan BSAN (Belajar Aman dan Nyaman — perlindungan anak, umpan balik positif tanpa mempermalukan kesalahan, dan partisipasi setara).',
        '',
        'ATURAN PENTING:',
        '- Gunakan bahasa Indonesia yang jernih, praktis, dan langsung bisa dipakai guru SD/MI.',
        '- Dilarang mengarang data statistik, angka persentase palsu, atau nama pribadi murid.',
        '- Setiap kolom berisi 2–4 kalimat ringkas dan padat manfaat.',
        '',
        'DATA AWAL LK 1 GURU:',
        `- Judul Media: ${title || '(Belum diisi)'}`,
        `- Jenjang & Kelas: ${schoolLevel} Kelas ${grade}`,
        `- Fokus Penguatan: ${focuses}`,
        `- Jenis Media: ${mediaType}`,
        `- Topik / Materi: ${subjectTopic || '(Belum diisi)'}`,
        `- Tujuan Pembelajaran: ${learningObjective || '(Belum diisi)'}`,
        `- Kesulitan Belajar Murid: ${studentDifficulties || '(Belum diisi)'}`,
      ].join('\n');

      const response = await generateJsonWithModelFallback(ai, {
        contents: prompt,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            classroomStrategy: {
              type: Type.STRING,
              description: 'Strategi penggunaan media di kelas termasuk pemanfaatan PID.',
            },
            offlineAlternative: {
              type: Type.STRING,
              description: 'Alternatif pembelajaran luring tanpa internet/listrik.',
            },
            inclusiveAdaptation: {
              type: Type.STRING,
              description: 'Penyesuaian pembelajaran inklusif untuk keragaman murid.',
            },
            pelitaLobarLink: {
              type: Type.STRING,
              description: 'Kaitan dengan program PELITA LOBAR Kabupaten Lombok Barat.',
            },
            bsanLink: {
              type: Type.STRING,
              description: 'Kaitan dengan prinsip BSAN (Belajar Aman dan Nyaman).',
            },
          },
          required: [
            'classroomStrategy',
            'offlineAlternative',
            'inclusiveAdaptation',
            'pelitaLobarLink',
            'bsanLink',
          ],
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'Model AI mengembalikan respons kosong. Silakan coba lagi.',
        });
      }

      const parsed = parseJsonResponse<{
        classroomStrategy?: string;
        offlineAlternative?: string;
        inclusiveAdaptation?: string;
        pelitaLobarLink?: string;
        bsanLink?: string;
      }>(rawText);

      return res.json({
        classroomStrategy: String(parsed.classroomStrategy ?? '').trim(),
        offlineAlternative: String(parsed.offlineAlternative ?? '').trim(),
        inclusiveAdaptation: String(parsed.inclusiveAdaptation ?? '').trim(),
        pelitaLobarLink: String(parsed.pelitaLobarLink ?? '').trim(),
        bsanLink: String(parsed.bsanLink ?? '').trim(),
      });
    } catch (err) {
      return handleGeminiRouteError(
        '/api/lk1-autofill',
        err,
        res,
        'Gagal menyusun rekomendasi otomatis dari AI. Silakan coba beberapa saat lagi atau isi secara manual.'
      );
    }
  });

  app.post('/api/classroom-sync', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Lk1AutofillRequest & {
        classroomStrategy?: string;
        offlineAlternative?: string;
        inclusiveAdaptation?: string;
        pelitaLobarLink?: string;
        bsanLink?: string;
        templateBlocks?: Array<{ section?: string; heading?: string; body?: string }>;
      };

      const title = String(body.title ?? '').trim();
      const subjectTopic = String(body.subjectTopic ?? '').trim();
      const learningObjective = String(body.learningObjective ?? '').trim();
      const studentDifficulties = String(body.studentDifficulties ?? '').trim();
      const schoolLevel = String(body.schoolLevel ?? 'SD').trim();
      const grade = Number(body.grade) || 4;
      const focuses =
        Array.isArray(body.focuses) && body.focuses.length > 0
          ? body.focuses.map(String).join(', ')
          : 'Literasi, Numerasi';
      const mediaType = String(body.mediaType ?? 'Slide Interaktif PID').trim();
      const classroomStrategy = String(body.classroomStrategy ?? '').trim();
      const pelitaLobarLink = String(body.pelitaLobarLink ?? '').trim();
      const blocksText = Array.isArray(body.templateBlocks)
        ? body.templateBlocks
            .slice(0, 5)
            .map((b, i) => `${i + 1}. [${b.section || 'Bagian'}] ${b.heading || ''}: ${b.body || ''}`)
            .join('\n')
        : '';

      if (!title && !subjectTopic && !learningObjective) {
        return res.status(400).json({
          error:
            'Isi minimal Judul Media, Topik Materi, atau Tujuan Pembelajaran di Learning Media Studio terlebih dahulu.',
        });
      }

      const ai = createGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Kunci API Gemini belum tersedia di server. Periksa pengaturan GEMINI_API_KEY pada panel Settings > Secrets.',
        });
      }

      const prompt = [
        'Anda adalah perancang aktivitas Papan Interaktif Digital (PID) untuk guru SD/MI Kabupaten Lombok Barat (pelatihan Komdigi × INOVASI).',
        'Berdasarkan isian Lembar Kerja 1 (LK 1) Learning Media Studio di bawah ini, hasilkan paket aktivitas kelas interaktif yang 100% sesuai topik, jenjang kelas, dan ramah anak:',
        '1. whiteboardPrompt: 1 kalimat pertanyaan pemantik menarik untuk ditulis di papan tulis PID di awal pelajaran.',
        '2. countingContext: 1 kalimat cerita kontekstual singkat (kehidupan sehari-hari Lombok Barat) untuk latihan berhitung yang berkaitan dengan topik LK 1.',
        '3. fractionContext: 1 kalimat cerita kontekstual singkat untuk simulasi pecahan yang berkaitan dengan topik/benda nyata di LK 1.',
        '4. flashcards: tepat 5 kartu belajar (front: konsep/pertanyaan ringkas, back: penjelasan mudah dipahami anak SD/MI, category: label fokus).',
        '5. matchingPairs: tepat 5 pasangan konsep dan penjelasan/contoh konkret yang benar-benar sesuai materi LK 1.',
        '6. wordBuilderItems: tepat 5 kata kunci literasi dari materi LK 1 (word: SATU KATA huruf kapital A-Z saja tanpa spasi/tanda baca panjang 4–10 huruf, hint: petunjuk ramah anak yang jelas).',
        '7. quizQuestions: tepat 4 soal pilihan ganda sesuai materi LK 1 (masing-masing 4 pilihan jawaban, correctIndex 0–3, dan explanation yang membangun tanpa mempermalukan kesalahan).',
        '',
        'ATURAN PENTING:',
        '- Semua isi wajib relevan dengan materi LK 1 berikut, jangan keluar dari topik guru.',
        '- Bahasa Indonesia jernih, cocok untuk usia murid sesuai kelas.',
        '- Dilarang menyertakan nama asli murid, data pribadi, atau statistik palsu.',
        '',
        'ISIAN LEARNING MEDIA STUDIO (LK 1):',
        `- Judul Media: ${title || '(Belum diisi)'}`,
        `- Jenjang & Kelas: ${schoolLevel} Kelas ${grade}`,
        `- Fokus Penguatan: ${focuses}`,
        `- Jenis Media: ${mediaType}`,
        `- Topik / Materi: ${subjectTopic || '(Belum diisi)'}`,
        `- Tujuan Pembelajaran: ${learningObjective || '(Belum diisi)'}`,
        `- Kesulitan Belajar Murid: ${studentDifficulties || '(Belum diisi)'}`,
        `- Strategi Kelas: ${classroomStrategy || '(Belum diisi)'}`,
        `- Kaitan PELITA LOBAR: ${pelitaLobarLink || '(Belum diisi)'}`,
        blocksText ? `- Blok Aktivitas Template:\n${blocksText}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateJsonWithModelFallback(ai, {
        contents: prompt,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            whiteboardPrompt: { type: Type.STRING },
            countingContext: { type: Type.STRING },
            fractionContext: { type: Type.STRING },
            flashcards: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  front: { type: Type.STRING },
                  back: { type: Type.STRING },
                  category: { type: Type.STRING },
                },
                required: ['front', 'back', 'category'],
              },
            },
            matchingPairs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  left: { type: Type.STRING },
                  right: { type: Type.STRING },
                },
                required: ['left', 'right'],
              },
            },
            wordBuilderItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  hint: { type: Type.STRING },
                },
                required: ['word', 'hint'],
              },
            },
            quizQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctIndex: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                },
                required: ['question', 'options', 'correctIndex', 'explanation'],
              },
            },
          },
          required: [
            'whiteboardPrompt',
            'countingContext',
            'fractionContext',
            'flashcards',
            'matchingPairs',
            'wordBuilderItems',
            'quizQuestions',
          ],
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'Model AI mengembalikan respons kosong. Silakan coba lagi.',
        });
      }

      const parsed = parseJsonResponse<Record<string, unknown>>(rawText);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiRouteError(
        '/api/classroom-sync',
        err,
        res,
        'Gagal memperbarui aktivitas Interactive Classroom dengan AI. Aktivitas lokal dari LK 1 tetap aktif digunakan.'
      );
    }
  });

  app.post('/api/template-autofill', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Lk1AutofillRequest & {
        templateName?: string;
        classroomStrategy?: string;
        offlineAlternative?: string;
        inclusiveAdaptation?: string;
        pelitaLobarLink?: string;
        bsanLink?: string;
      };

      const title = String(body.title ?? '').trim();
      const subjectTopic = String(body.subjectTopic ?? '').trim();
      const learningObjective = String(body.learningObjective ?? '').trim();
      const studentDifficulties = String(body.studentDifficulties ?? '').trim();
      const schoolLevel = String(body.schoolLevel ?? 'SD').trim();
      const grade = Number(body.grade) || 4;
      const focuses =
        Array.isArray(body.focuses) && body.focuses.length > 0
          ? body.focuses.map(String).join(', ')
          : 'Literasi, Numerasi';
      const mediaType = String(body.mediaType ?? 'Slide Interaktif PID').trim();
      const templateName = String(body.templateName ?? 'Aktivitas Terbimbing').trim();
      const classroomStrategy = String(body.classroomStrategy ?? '').trim();
      const offlineAlternative = String(body.offlineAlternative ?? '').trim();
      const inclusiveAdaptation = String(body.inclusiveAdaptation ?? '').trim();
      const pelitaLobarLink = String(body.pelitaLobarLink ?? '').trim();
      const bsanLink = String(body.bsanLink ?? '').trim();

      if (!title && !subjectTopic && !learningObjective) {
        return res.status(400).json({
          error:
            'Isi minimal Judul Media, Topik Materi, atau Tujuan Pembelajaran di LK 1 sebelum mengisi template media.',
        });
      }

      const ai = createGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Kunci API Gemini belum tersedia di server. Periksa pengaturan GEMINI_API_KEY pada panel Settings > Secrets.',
        });
      }

      const prompt = [
        'Anda adalah perancang media pembelajaran SD/MI dan fasilitator pelatihan Komdigi × INOVASI Kabupaten Lombok Barat.',
        `Susun tepat 4 blok aktivitas untuk Editor Media Berbasis Template dengan jenis template "${templateName}" berdasarkan isian LK 1 berikut.`,
        'Setiap blok wajib memiliki:',
        '- section: label singkat tahapan (misal Pemantik, Eksplorasi Terbimbing, Latihan & Kolaborasi, Refleksi; atau Layar 1–4; atau Kartu 1–4 sesuai jenis template).',
        '- heading: judul layar/aktivitas yang jelas dan menarik untuk murid SD/MI (maksimal 10 kata).',
        '- body: instruksi konkret atau penjelasan materi yang langsung bisa ditampilkan di PID dan dipakai sebagai langkah LKPD luring (2–3 kalimat).',
        '- teacherNote: tips panduan guru singkat yang memadukan aspek inklusif, alternatif luring, PELITA LOBAR, atau BSAN (1–2 kalimat).',
        '',
        'ATURAN PENTING:',
        '- 100% sesuai topik, jenjang kelas, dan konteks LK 1 guru.',
        '- Dilarang mengarang data statistik, skor palsu, atau nama pribadi murid.',
        '',
        'DATA LK 1 GURU:',
        `- Judul Media: ${title || '(Belum diisi)'}`,
        `- Jenjang & Kelas: ${schoolLevel} Kelas ${grade}`,
        `- Fokus Penguatan: ${focuses}`,
        `- Jenis Media: ${mediaType}`,
        `- Topik / Materi: ${subjectTopic || '(Belum diisi)'}`,
        `- Tujuan Pembelajaran: ${learningObjective || '(Belum diisi)'}`,
        `- Kesulitan Belajar Murid: ${studentDifficulties || '(Belum diisi)'}`,
        `- Strategi Kelas: ${classroomStrategy || '(Belum diisi)'}`,
        `- Alternatif Luring: ${offlineAlternative || '(Belum diisi)'}`,
        `- Penyesuaian Inklusif: ${inclusiveAdaptation || '(Belum diisi)'}`,
        `- Kaitan PELITA LOBAR: ${pelitaLobarLink || '(Belum diisi)'}`,
        `- Kaitan BSAN: ${bsanLink || '(Belum diisi)'}`,
      ].join('\n');

      const response = await generateJsonWithModelFallback(ai, {
        contents: prompt,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            blocks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  section: { type: Type.STRING },
                  heading: { type: Type.STRING },
                  body: { type: Type.STRING },
                  teacherNote: { type: Type.STRING },
                },
                required: ['section', 'heading', 'body', 'teacherNote'],
              },
            },
          },
          required: ['blocks'],
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'Model AI mengembalikan respons kosong. Silakan coba lagi.',
        });
      }

      const parsed = parseJsonResponse<{
        blocks?: Array<{
          section?: string;
          heading?: string;
          body?: string;
          teacherNote?: string;
        }>;
      }>(rawText);

      const blocks = Array.isArray(parsed.blocks)
        ? parsed.blocks
            .slice(0, 6)
            .map((b, idx) => ({
              id: `blk-ai-${Date.now()}-${idx + 1}`,
              section: String(b.section ?? `Bagian ${idx + 1}`).trim(),
              heading: String(b.heading ?? '').trim(),
              body: String(b.body ?? '').trim(),
              teacherNote: String(b.teacherNote ?? '').trim(),
            }))
            .filter((b) => b.heading.length > 0 || b.body.length > 0)
        : [];

      if (blocks.length === 0) {
        return res.status(502).json({
          error: 'AI belum menghasilkan blok template yang valid.',
        });
      }

      return res.json({ blocks });
    } catch (err) {
      return handleGeminiRouteError(
        '/api/template-autofill',
        err,
        res,
        'Gagal mengisi template media otomatis dengan AI.'
      );
    }
  });

  app.post('/api/carousel-generate', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        prompt?: string;
        slideCount?: number;
        footerNote?: string;
      };

      const promptText = String(body.prompt ?? '').trim();
      const slideCount = Math.max(5, Math.min(7, Number(body.slideCount) || 7));
      const footerNote =
        String(body.footerNote ?? '').trim() ||
        'Praktik Baik Guru SD/MI · Komdigi × INOVASI Lombok Barat';

      if (!promptText) {
        return res.status(400).json({
          error: 'Data proyek atau prompt carousel tidak boleh kosong.',
        });
      }

      const ai = createGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Kunci API Gemini belum tersedia di server. Periksa pengaturan GEMINI_API_KEY pada panel Settings > Secrets.',
        });
      }

      const response = await generateJsonWithModelFallback(ai, {
        contents: promptText,
        systemInstruction:
          `Anda menyusun tepat ${slideCount} halaman naskah Carousel praktik baik guru SD/MI Kabupaten Lombok Barat. ` +
          'Hanya gunakan fakta dari catatan guru yang diberikan. Dilarang mengarang angka persentase, skor palsu, atau nama pribadi murid. ' +
          'Setiap judul singkat (maks 8 kata) dan isi ringkas (maks 220 karakter) agar terbaca jelas pada ukuran 1080x1350 px.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            slides: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  role: {
                    type: Type.STRING,
                    description:
                      'Salah satu dari: Judul, Masalah, Aksi 1, Aksi 2, Hasil, Refleksi, Penutup',
                  },
                  title: { type: Type.STRING },
                  body: { type: Type.STRING },
                  footerNote: { type: Type.STRING },
                },
                required: ['role', 'title', 'body'],
              },
            },
          },
          required: ['slides'],
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'Model AI mengembalikan respons kosong untuk carousel.',
        });
      }

      const parsed = parseJsonResponse<{
        slides?: Array<{
          role?: string;
          title?: string;
          body?: string;
          footerNote?: string;
        }>;
      }>(rawText);

      const slides = Array.isArray(parsed.slides)
        ? parsed.slides.slice(0, 7).map((s) => ({
            role: String(s.role ?? '').trim(),
            title: String(s.title ?? '').trim(),
            body: String(s.body ?? '').trim(),
            footerNote: String(s.footerNote ?? footerNote).trim() || footerNote,
          }))
        : [];

      if (slides.length === 0) {
        return res.status(502).json({
          error: 'Model AI belum menghasilkan slide carousel yang valid.',
        });
      }

      return res.json({ slides });
    } catch (err) {
      return handleGeminiRouteError(
        '/api/carousel-generate',
        err,
        res,
        'Gagal menyusun slide carousel dengan AI.'
      );
    }
  });

  if (!IS_PROD) {
    app.get('/dev-sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(
        `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.registration.unregister();
  })());
});`
      );
    });

    app.use((req, res, next) => {
      if (req.method === 'GET' && req.headers.accept?.includes('text/html')) {
        res.setHeader('Cache-Control', 'no-store');
      }
      next();
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          server: httpServer,
        },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output tidak ditemukan.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Digital Teacher Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
