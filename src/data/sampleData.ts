import type {
  CarouselSlide,
  FlashcardItem,
  QuizQuestion,
  StudioProject,
} from '../types/studio';

export function createDefaultCarouselSlides(authorLine: string): CarouselSlide[] {
  const footer = authorLine || 'Praktik Baik Guru SD/MI · Komdigi × INOVASI';
  return [
    {
      id: 'slide-1',
      role: 'Judul',
      title: 'Belajar Pecahan Kontekstual dengan Papan Interaktif',
      body: 'Praktik baik numerasi kelas 4 SD menggunakan visualisasi benda sehari-hari di Lombok Barat.',
      footerNote: footer,
      imageDataUrl: null,
      imageLayout: 'none',
      textAlign: 'center',
    },
    {
      id: 'slide-2',
      role: 'Masalah',
      title: 'Tantangan di Kelas',
      body: 'Sebagian murid kelas 4 kesulitan membandingkan nilai pecahan berpenyebut berbeda ketika hanya melihat angka abstrak di buku paket.',
      footerNote: footer,
      imageDataUrl: null,
      imageLayout: 'none',
      textAlign: 'left',
    },
    {
      id: 'slide-3',
      role: 'Aksi 1',
      title: 'Visualisasi Bersama di PID',
      body: 'Guru menampilkan simulasi pecahan di Papan Interaktif Digital dan meminta murid membagi loyang kue jajanan tradisional menjadi 2, 4, dan 8 bagian.',
      footerNote: footer,
      imageDataUrl: null,
      imageLayout: 'none',
      textAlign: 'left',
    },
    {
      id: 'slide-4',
      role: 'Aksi 2',
      title: 'Kolaborasi & Alternatif Luring',
      body: 'Murid berpasangan menggunakan kartu pecahan kertas bagi kelompok yang memerlukan pendampingan konkret sambil mencocokkan hasil di papan.',
      footerNote: footer,
      imageDataUrl: null,
      imageLayout: 'none',
      textAlign: 'left',
    },
    {
      id: 'slide-5',
      role: 'Hasil',
      title: 'Perubahan yang Diamati',
      body: 'Berdasarkan catatan observasi guru (ilustratif), murid lebih aktif maju ke depan dan mampu menjelaskan dengan kalimat sendiri mengapa 1/2 lebih besar dari 1/4.',
      footerNote: footer,
      imageDataUrl: null,
      imageLayout: 'none',
      textAlign: 'left',
    },
    {
      id: 'slide-6',
      role: 'Refleksi',
      title: 'Refleksi Pembelajaran',
      body: 'Visualisasi interaktif membantu menjembatani konsep abstrak, namun manajemen giliran maju perlu diatur agar semua murid mendapat kesempatan merata.',
      footerNote: footer,
      imageDataUrl: null,
      imageLayout: 'none',
      textAlign: 'left',
    },
    {
      id: 'slide-7',
      role: 'Penutup',
      title: 'Siap Dicoba di Kelas Bapak/Ibu?',
      body: 'Adaptasikan konteks jajanan atau benda lokal di sekitar sekolah agar pecahan terasa dekat dengan keseharian murid.',
      footerNote: footer,
      imageDataUrl: null,
      imageLayout: 'none',
      textAlign: 'center',
    },
  ];
}

export function createSampleIllustrativeProject(): StudioProject {
  const now = new Date().toISOString();
  const sampleArticleBody = `Memahami Pecahan Lewat Kue Tradisional di Papan Interaktif Digital (Contoh Ilustratif)

Di awal semester, saya mengamati sebagian murid kelas 4 masih tertukar saat membandingkan pecahan sederhana seperti 1/2 dan 1/4. Ketika hanya membaca angka di papan tulis biasa, beberapa murid mengira 1/4 lebih besar karena angka 4 lebih besar dari 2. Kondisi ini juga terlihat saat latihan soal cerita tentang membagi makanan bersama teman.

Untuk membantu murid memahami makna pembilang dan penyebut secara konkret, saya merancang media simulasi pecahan yang ditampilkan melalui Papan Interaktif Digital (PID). Pembelajaran dimulai dengan cerita ringan tentang membagi kue serabi dan potongan semangka saat jam istirahat. Murid secara bergantian menyentuh layar PID untuk mengubah jumlah potongan dan membandingkan luas bagian yang diarsir. Bagi murid yang membutuhkan dukungan tambahan atau saat listrik padam, saya menyiapkan kartu potongan lingkaran dari kertas warna yang bisa ditumpuk langsung di meja.

Berdasarkan catatan observasi harian selama dua kali pertemuan, suasana diskusi kelompok menjadi jauh lebih hidup. Murid yang sebelumnya ragu-ragu mulai berani menunjuk bagian kue di layar dan menjelaskan dengan bahasa sendiri mengapa satu bagian dari dua potongan lebih besar daripada satu bagian dari empat potongan. Pada latihan formatif singkat di akhir sesi, mayoritas murid dapat mengurutkan tiga pecahan sederhana dengan tepat dan mampu menggambar ilustrasinya di buku catatan masing-masing.

Dari praktik ini saya belajar bahwa teknologi di kelas paling bermakna ketika dipadukan dengan konteks yang akrab dengan kehidupan murid serta lingkungan belajar yang aman dan inklusif. Pengaturan giliran menggunakan pengacak nomor membantu murid menunggu dengan tertib, adil, dan saling menghargai pendapat teman saat berdiskusi di depan papan. Pada pertemuan berikutnya, saya berencana memperluas aktivitas ini ke penjumlahan pecahan berpenyebut sama serta membagikan panduan luring kepada rekan guru di kelompok kerja guru agar tetap dapat diterapkan meskipun tanpa koneksi internet. (Catatan: Seluruh narasi pada proyek ini adalah contoh ilustratif untuk latihan workshop dan bukan data kelas nyata.)`;

  return {
    id: 'sample-illustrative-01',
    name: '[Contoh Ilustratif] Numerasi Pecahan Kelas 4 SD',
    teacherName: 'Guru Inti (Contoh Ilustratif)',
    schoolName: 'SDN Percontohan Lombok Barat (Ilustratif)',
    isSampleIllustrative: true,
    createdAt: now,
    updatedAt: now,
    lastVisitedModule: 'dashboard',
    learningMedia: {
      title: 'Simulasi Pecahan Kue Tradisional Lombok',
      schoolLevel: 'SD',
      grade: 4,
      focuses: ['Numerasi', 'Literasi'],
      subjectTopic: 'Membandingkan dan Mengurutkan Pecahan Sederhana',
      learningObjective:
        'Murid mampu membandingkan dua pecahan sederhana (1/2, 1/3, 1/4, 2/4, 3/4) menggunakan representasi visual konkret dan menjelaskan alasannya secara lisan.',
      studentDifficulties:
        'Murid sering menganggap penyebut yang lebih besar berarti nilai pecahan lebih besar (misalnya mengira 1/4 > 1/2) karena belum mengaitkan lambang bilangan dengan ukuran bagian utuh.',
      mediaType: 'Simulasi Visual Numerasi',
      classroomStrategy:
        '1) Apersepsi cerita berbagi makanan (5 menit), 2) Eksplorasi interaktif di PID secara bergantian menggunakan pengacak nomor (15 menit), 3) Diskusi berpasangan & kuis formatif (15 menit), 4) Refleksi bersama (5 menit).',
      offlineAlternative:
        'Menggunakan kartu lipat kertas warna berbentuk lingkaran dan persegi yang dibagi menjadi 2, 3, 4, dan 8 bagian agar tetap berjalan saat listrik atau internet tidak tersedia.',
      inclusiveAdaptation:
        'Ukuran huruf besar kontras tinggi di PID, warna bagian pecahan dilengkapi pola angka yang jelas, serta pendampingan teman sebaya untuk murid yang memerlukan waktu lebih lama.',
      pelitaLobarLink:
        'Mendukung penguatan numerasi dasar dan literasi matematis konteks budaya lokal Kabupaten Lombok Barat (PELITA LOBAR).',
      bsanLink:
        'Menerapkan prinsip Belajar Aman dan Nyaman (BSAN): umpan balik positif tanpa mempermalukan kesalahan jawaban murid serta giliran partisipasi yang adil.',
      rtcfPrompt: '',
      aiPastedResult: '',
      aiReviewedNotes: 'Contoh ilustratif siap disunting oleh peserta pelatihan.',
      aiResultSavedAt: null,
      templateName: 'Eksplorasi PID',
      templateBlocks: [
        {
          id: 'blk-1',
          section: 'Pemantik',
          heading: 'Berbagi Kue Serabi di Jam Istirahat',
          body: 'Jika satu kue dibagi dua sama besar dan satu kue lain dibagi empat sama besar, potongan mana yang lebih besar?',
          teacherNote: 'Ajak 2 murid memperagakan langsung di PID.',
        },
        {
          id: 'blk-2',
          section: 'Eksplorasi',
          heading: 'Bandingkan 1/2 dan 1/4 di Layar',
          body: 'Ubah jumlah penyebut pada simulasi pecahan, lalu amati ukuran tiap potongannya.',
          teacherNote: 'Tegaskan bahwa makin banyak potongan dari benda yang sama, makin kecil ukuran satu potongannya.',
        },
        {
          id: 'blk-3',
          section: 'Latihan',
          heading: 'Tantangan Pasangan Pecahan',
          body: 'Cocokkan gambar arsiran dengan lambang pecahan yang tepat bersama teman sebangku.',
          teacherNote: 'Gunakan versi kartu kertas bila listrik padam.',
        },
      ],
      peerReviewChecklist: [
        {
          id: 'pr-1',
          criterion: 'Tujuan pembelajaran selaras dengan jenjang kelas dan kesulitan murid',
          checked: true,
          notes: 'Sudah sesuai fase B kelas 4.',
        },
        {
          id: 'pr-2',
          criterion: 'Tampilan mudah dibaca dari bangku belakang di layar PID',
          checked: true,
          notes: 'Kontras teks dan ukuran font memadai.',
        },
        {
          id: 'pr-3',
          criterion: 'Tersedia alternatif luring dan penyesuaian inklusif',
          checked: true,
          notes: 'Kartu lipat kertas disiapkan.',
        },
        {
          id: 'pr-4',
          criterion: 'Tidak memuat data pribadi murid dan aman untuk anak',
          checked: false,
          notes: 'Periksa ulang sebelum dipakai di kelas.',
        },
      ],
      savedLinks: [
        {
          id: 'lnk-sample-1',
          label: 'Contoh Referensi Modul Ajar Numerasi (Ilustratif)',
          url: 'https://sites.google.com/view/contoh-ilustratif-guru-lobar',
          category: 'Media',
          notes: 'Tautan ilustratif — ganti dengan tautan asli milik Bapak/Ibu.',
        },
      ],
    },
    article: {
      workingTitle: 'Memahami Pecahan Lewat Kue Tradisional di Papan Interaktif Digital',
      problem:
        'Sebagian murid kelas 4 masih tertukar saat membandingkan pecahan 1/2 dan 1/4 ketika hanya melihat angka abstrak tanpa alat peraga visual.',
      action:
        'Guru memanfaatkan simulasi pecahan di Papan Interaktif Digital dengan konteks membagi jajanan tradisional, dipadukan kartu potongan kertas warna untuk diskusi berpasangan dan alternatif luring.',
      result:
        'Berdasarkan catatan observasi guru (ilustratif), murid lebih percaya diri maju ke depan dan mampu menjelaskan dengan kalimat sendiri mengapa 1/2 lebih besar dari 1/4 serta menggambar ilustrasinya.',
      reflection:
        'Perpaduan visualisasi PID dan benda konkret membantu pemahaman konsep; pengaturan giliran menggunakan pengacak nomor perlu terus dijaga agar semua murid terlibat setara.',
      supportingMaterials:
        'Rancangan media LK 1, foto karya catatan murid tanpa wajah (dengan izin), dan lembar kerja kartu pecahan luring.',
      generatedPrompt: '',
      aiPastedDraft: '',
      editorText: sampleArticleBody,
      aiResultSavedAt: null,
      claimVerifications: [
        {
          id: 'clm-1',
          claim: 'Murid lebih berani menjelaskan perbedaan ukuran 1/2 dan 1/4 dengan bahasa sendiri.',
          evidenceSource: 'Catatan observasi harian guru (contoh ilustratif)',
          verifiedByTeacher: true,
        },
        {
          id: 'clm-2',
          claim: 'Mayoritas murid dapat mengurutkan tiga pecahan sederhana dan menggambar ilustrasinya.',
          evidenceSource: 'Rekap hasil latihan formatif buku catatan murid (contoh ilustratif)',
          verifiedByTeacher: false,
        },
      ],
    },
    carousel: {
      width: 1080,
      height: 1350,
      templateId: 'navy-editorial',
      primaryColor: '#102C58',
      accentColor: '#F5B82E',
      backgroundColor: '#F8FAFC',
      textColor: '#1E293B',
      fontFamily: 'Plus Jakarta Sans',
      titleFontSize: 60,
      bodyFontSize: 34,
      slides: createDefaultCarouselSlides('Contoh Ilustratif · Komdigi × INOVASI Lombok Barat'),
    },
    publishing: {
      teacherName: 'Guru Inti (Contoh Ilustratif)',
      schoolName: 'SDN Percontohan Lombok Barat (Ilustratif)',
      district: 'Kabupaten Lombok Barat',
      googleSiteUrl: 'https://sites.google.com/view/contoh-ilustratif-guru-lobar',
      sitePublishedConfirmedByTeacher: false,
      selfReportSubmittedByTeacher: false,
      siteSummary:
        'Halaman portofolio praktik baik pembelajaran numerasi kelas 4 SD berisi artikel, carousel 7 halaman, dan panduan aktivitas luring.',
      resourceLinks: [
        {
          id: 'pub-1',
          label: 'Media Simulasi Pecahan (Ilustratif)',
          url: 'https://sites.google.com/view/contoh-ilustratif-guru-lobar/media',
          category: 'Media',
          notes: 'Ganti dengan tautan media Bapak/Ibu.',
        },
        {
          id: 'pub-2',
          label: 'Artikel Praktik Baik LK 3 (Ilustratif)',
          url: 'https://sites.google.com/view/contoh-ilustratif-guru-lobar/artikel',
          category: 'Artikel',
          notes: 'Ganti dengan tautan halaman artikel di Google Sites.',
        },
      ],
      safetyChecklist: [
        {
          id: 'sc-1',
          label: 'Tidak ada nama lengkap murid, NISN, nomor HP, atau alamat pribadi',
          checked: true,
        },
        {
          id: 'sc-2',
          label: 'Foto/video kegiatan sudah mendapat izin atau tidak menampakkan wajah murid',
          checked: false,
        },
        {
          id: 'sc-3',
          label: 'Tautan Google Sites sudah dibuka di mode penyamaran (incognito) dan dapat diakses publik',
          checked: false,
        },
        {
          id: 'sc-4',
          label: 'Artikel dan carousel bebas dari klaim/angka rekaan AI',
          checked: true,
        },
      ],
      pengimbasan: {
        targetAudience: 'Rekan guru SD/MI di Gugus Sekolah / KKG Kecamatan',
        sessionFormat: 'Praktik terbimbing 90 menit (1 sesi pengenalan LK 1, 1 sesi praktik PID & LK 3)',
        keyTakeaways:
          'Guru mampu merancang media belajar yang tetap berjalan luring, menggunakan PID secara interaktif, dan mendokumentasikan praktik baik secara aman.',
        practiceAgenda:
          '00–20 menit: Pengenalan alur LK 1 & perlindungan anak | 20–55 menit: Demo PID & simulasi pecahan | 55–90 menit: Menulis catatan praktik baik dan pratinjau Google Sites.',
        offlineHandoutNotes:
          'Cetak formulir LK 1 dan LK 3 serta siapkan berkas PDF hasil ekspor Carousel sebagai contoh luring.',
      },
    },
    childProtection: {
      noPersonalStudentData: true,
      photoVideoConsentObtained: false,
      noSensitiveInfo: true,
      visualAppropriatenessChecked: true,
      claimsAccuracyVerified: false,
      responsibleAiUsageChecked: true,
      humanFinalConfirmation: false,
      confirmedByName: '',
      confirmedAt: null,
    },
  };
}

export function createBlankProject(params: {
  name: string;
  teacherName: string;
  schoolName: string;
}): StudioProject {
  const now = new Date().toISOString();
  const id = `proj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const authorLine = [params.teacherName, params.schoolName].filter(Boolean).join(' · ') || 'Praktik Baik Guru SD/MI';

  return {
    id,
    name: params.name.trim(),
    teacherName: params.teacherName.trim(),
    schoolName: params.schoolName.trim(),
    isSampleIllustrative: false,
    createdAt: now,
    updatedAt: now,
    lastVisitedModule: 'media',
    learningMedia: {
      title: params.name.trim(),
      schoolLevel: 'SD',
      grade: 4,
      focuses: ['Literasi'],
      subjectTopic: '',
      learningObjective: '',
      studentDifficulties: '',
      mediaType: 'Slide Interaktif PID',
      classroomStrategy: '',
      offlineAlternative: '',
      inclusiveAdaptation: '',
      pelitaLobarLink: '',
      bsanLink: '',
      rtcfPrompt: '',
      aiPastedResult: '',
      aiReviewedNotes: '',
      aiResultSavedAt: null,
      templateName: 'Aktivitas Terbimbing',
      templateBlocks: [
        {
          id: `blk-${Date.now()}-1`,
          section: 'Pemantik',
          heading: 'Pertanyaan Awal di Kelas',
          body: '',
          teacherNote: '',
        },
        {
          id: `blk-${Date.now()}-2`,
          section: 'Aktivitas Inti',
          heading: 'Eksplorasi Bersama Murid',
          body: '',
          teacherNote: '',
        },
        {
          id: `blk-${Date.now()}-3`,
          section: 'Refleksi',
          heading: 'Kesimpulan & Umpan Balik',
          body: '',
          teacherNote: '',
        },
      ],
      peerReviewChecklist: [
        {
          id: 'pr-1',
          criterion: 'Tujuan pembelajaran selaras dengan jenjang kelas dan kesulitan murid',
          checked: false,
          notes: '',
        },
        {
          id: 'pr-2',
          criterion: 'Tampilan mudah dibaca dari bangku belakang di layar PID',
          checked: false,
          notes: '',
        },
        {
          id: 'pr-3',
          criterion: 'Tersedia alternatif luring dan penyesuaian inklusif',
          checked: false,
          notes: '',
        },
        {
          id: 'pr-4',
          criterion: 'Tidak memuat data pribadi murid dan aman untuk anak',
          checked: false,
          notes: '',
        },
      ],
      savedLinks: [],
    },
    article: {
      workingTitle: params.name.trim(),
      problem: '',
      action: '',
      result: '',
      reflection: '',
      supportingMaterials: '',
      generatedPrompt: '',
      aiPastedDraft: '',
      editorText: '',
      aiResultSavedAt: null,
      claimVerifications: [],
    },
    carousel: {
      width: 1080,
      height: 1350,
      templateId: 'navy-editorial',
      primaryColor: '#102C58',
      accentColor: '#F5B82E',
      backgroundColor: '#F8FAFC',
      textColor: '#1E293B',
      fontFamily: 'Plus Jakarta Sans',
      titleFontSize: 60,
      bodyFontSize: 34,
      slides: [
        {
          id: `${id}-s1`,
          role: 'Judul',
          title: params.name.trim() || 'Judul Praktik Baik',
          body: 'Ringkasan singkat praktik baik pembelajaran di kelas.',
          footerNote: authorLine,
          imageDataUrl: null,
          imageLayout: 'none',
          textAlign: 'center',
        },
        {
          id: `${id}-s2`,
          role: 'Masalah',
          title: 'Tantangan di Kelas',
          body: 'Tuliskan tantangan belajar murid yang melatarbelakangi praktik ini.',
          footerNote: authorLine,
          imageDataUrl: null,
          imageLayout: 'none',
          textAlign: 'left',
        },
        {
          id: `${id}-s3`,
          role: 'Aksi 1',
          title: 'Langkah Aksi 1',
          body: 'Jelaskan tahap pertama pelaksanaan media atau strategi di kelas.',
          footerNote: authorLine,
          imageDataUrl: null,
          imageLayout: 'none',
          textAlign: 'left',
        },
        {
          id: `${id}-s4`,
          role: 'Aksi 2',
          title: 'Langkah Aksi 2',
          body: 'Jelaskan pendampingan murid, diskusi, atau alternatif luring.',
          footerNote: authorLine,
          imageDataUrl: null,
          imageLayout: 'none',
          textAlign: 'left',
        },
        {
          id: `${id}-s5`,
          role: 'Hasil',
          title: 'Hasil yang Diamati',
          body: 'Tuliskan perubahan belajar berdasarkan catatan observasi nyata guru.',
          footerNote: authorLine,
          imageDataUrl: null,
          imageLayout: 'none',
          textAlign: 'left',
        },
        {
          id: `${id}-s6`,
          role: 'Refleksi',
          title: 'Refleksi Guru',
          body: 'Tuliskan pelajaran yang dipetik dan rencana tindak lanjut.',
          footerNote: authorLine,
          imageDataUrl: null,
          imageLayout: 'none',
          textAlign: 'left',
        },
      ],
    },
    publishing: {
      teacherName: params.teacherName.trim(),
      schoolName: params.schoolName.trim(),
      district: 'Kabupaten Lombok Barat',
      googleSiteUrl: '',
      sitePublishedConfirmedByTeacher: false,
      selfReportSubmittedByTeacher: false,
      siteSummary: '',
      resourceLinks: [],
      safetyChecklist: [
        {
          id: 'sc-1',
          label: 'Tidak ada nama lengkap murid, NISN, nomor HP, atau alamat pribadi',
          checked: false,
        },
        {
          id: 'sc-2',
          label: 'Foto/video kegiatan sudah mendapat izin atau tidak menampakkan wajah murid',
          checked: false,
        },
        {
          id: 'sc-3',
          label: 'Tautan Google Sites sudah dibuka di mode penyamaran (incognito) dan dapat diakses publik',
          checked: false,
        },
        {
          id: 'sc-4',
          label: 'Artikel dan carousel bebas dari klaim/angka rekaan AI',
          checked: false,
        },
      ],
      pengimbasan: {
        targetAudience: 'Rekan guru SD/MI di sekolah atau KKG',
        sessionFormat: 'Workshop praktik terbimbing 60–90 menit',
        keyTakeaways: '',
        practiceAgenda: '',
        offlineHandoutNotes: '',
      },
    },
    childProtection: {
      noPersonalStudentData: false,
      photoVideoConsentObtained: false,
      noSensitiveInfo: false,
      visualAppropriatenessChecked: false,
      claimsAccuracyVerified: false,
      responsibleAiUsageChecked: false,
      humanFinalConfirmation: false,
      confirmedByName: params.teacherName.trim(),
      confirmedAt: null,
    },
  };
}

export const INITIAL_FLASHCARDS: FlashcardItem[] = [
  {
    id: 'fc-1',
    front: '1/2 (Satu per dua)',
    back: 'Satu benda utuh dibagi menjadi 2 bagian sama besar, lalu diambil 1 bagian.',
    category: 'Numerasi',
  },
  {
    id: 'fc-2',
    front: 'Ide Pokok Paragraf',
    back: 'Gagasan utama yang menjadi inti pembahasan dalam sebuah paragraf.',
    category: 'Literasi',
  },
  {
    id: 'fc-3',
    front: 'Gotong Royong',
    back: 'Bekerja sama dengan sukarela untuk menyelesaikan tugas bersama di kelas atau lingkungan.',
    category: 'Karakter',
  },
  {
    id: 'fc-4',
    front: 'Keliling Persegi',
    back: 'Jumlah panjang keempat sisi persegi (4 × panjang sisi).',
    category: 'Numerasi',
  },
  {
    id: 'fc-5',
    front: 'Kalimat Tanya',
    back: 'Kalimat yang digunakan untuk menanyakan sesuatu dan diakhiri tanda tanya (?).',
    category: 'Literasi',
  },
];

export const MATCHING_PAIRS = [
  { id: 'm1', left: '1/2', right: 'Setengah bagian utuh' },
  { id: 'm2', left: 'Segitiga', right: 'Memiliki 3 sisi dan 3 sudut' },
  { id: 'm3', left: 'Persegi', right: '4 sisi sama panjang, 4 sudut siku-siku' },
  { id: 'm4', left: 'Lingkaran', right: 'Memiliki 1 sisi lengkung tanpa sudut' },
  { id: 'm5', left: '3/4', right: 'Tiga bagian dari empat potongan sama besar' },
];

export const WORD_BUILDER_ITEMS = [
  { word: 'LITERASI', hint: 'Kemampuan memahami, mengolah, dan menggunakan informasi bacaan.' },
  { word: 'PECAHAN', hint: 'Bilangan yang menyatakan bagian dari keseluruhan.' },
  { word: 'SEGITIGA', hint: 'Bangun datar yang memiliki tiga sisi.' },
  { word: 'INKLUSIF', hint: 'Pembelajaran yang ramah dan menerima keberagaman semua murid.' },
  { word: 'LOMBOK', hint: 'Nama pulau tempat Kabupaten Lombok Barat berada.' },
];

export const CLASSROOM_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    question: 'Satu buah semangka dipotong menjadi 4 bagian sama besar. Jika Rina mengambil 1 potong, berapa bagian yang diambil Rina?',
    options: ['1/2', '1/3', '1/4', '4/1'],
    correctIndex: 2,
    explanation: 'Satu potongan dari empat bagian sama besar ditulis sebagai pecahan 1/4.',
  },
  {
    id: 'q2',
    question: 'Manakah pecahan yang nilainya lebih besar antara 1/2 dan 1/4 dari dua kue berukuran sama?',
    options: ['1/4 lebih besar', '1/2 lebih besar', 'Keduanya sama besar', 'Tidak dapat dibandingkan'],
    correctIndex: 1,
    explanation: 'Kue yang dibagi 2 menghasilkan potongan lebih besar dibandingkan kue yang sama jika dibagi 4.',
  },
  {
    id: 'q3',
    question: 'Bangun datar yang memiliki 2 pasang sisi berhadapan sama panjang dan 4 sudut siku-siku adalah…',
    options: ['Segitiga sama sisi', 'Trapesium', 'Persegi panjang', 'Lingkaran'],
    correctIndex: 2,
    explanation: 'Persegi panjang memiliki 4 sudut siku-siku (90°) dan sisi berhadapan yang sama panjang.',
  },
  {
    id: 'q4',
    question: 'Tanda baca yang tepat untuk mengakhiri kalimat "Di mana kamu menyimpan buku cerita itu" adalah…',
    options: ['Tanda titik (.)', 'Tanda koma (,)', 'Tanda seru (!)', 'Tanda tanya (?)'],
    correctIndex: 3,
    explanation: 'Kata "Di mana" menunjukkan kalimat tanya sehingga diakhiri dengan tanda tanya (?).',
  },
];

export const GEOMETRY_SHAPES = [
  {
    id: 'persegi',
    name: 'Persegi',
    sides: 4,
    corners: 4,
    formulaArea: 'sisi × sisi',
    formulaPerimeter: '4 × sisi',
    description: 'Keempat sisinya sama panjang dan keempat sudutnya siku-siku (90°).',
    realWorld: 'Ubin lantai kelas, papan catur, sapu tangan.',
  },
  {
    id: 'persegi-panjang',
    name: 'Persegi Panjang',
    sides: 4,
    corners: 4,
    formulaArea: 'panjang × lebar',
    formulaPerimeter: '2 × (panjang + lebar)',
    description: 'Memiliki dua pasang sisi berhadapan yang sejajar dan sama panjang.',
    realWorld: 'Papan tulis, pintu kelas, permukaan buku tulis.',
  },
  {
    id: 'segitiga',
    name: 'Segitiga',
    sides: 3,
    corners: 3,
    formulaArea: '1/2 × alas × tinggi',
    formulaPerimeter: 'sisi A + sisi B + sisi C',
    description: 'Memiliki tiga sisi lurus dan tiga titik sudut dengan jumlah sudut 180°.',
    realWorld: 'Penggaris segitiga, atap rumah, rambu lalu lintas.',
  },
  {
    id: 'lingkaran',
    name: 'Lingkaran',
    sides: 1,
    corners: 0,
    formulaArea: 'π × r × r',
    formulaPerimeter: '2 × π × r',
    description: 'Dibatasi satu garis lengkung tertutup dengan jarak sama dari titik pusat.',
    realWorld: 'Jam dinding kelas, roda sepeda, koin logam.',
  },
  {
    id: 'belah-ketupat',
    name: 'Belah Ketupat',
    sides: 4,
    corners: 4,
    formulaArea: '1/2 × diagonal 1 × diagonal 2',
    formulaPerimeter: '4 × sisi',
    description: 'Keempat sisinya sama panjang dengan diagonal saling berpotongan tegak lurus.',
    realWorld: 'Ketupat lebaran, motif kain tenun tradisional Sasak.',
  },
];
