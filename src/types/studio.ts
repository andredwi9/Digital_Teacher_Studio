export type StudioModuleId =
  | 'dashboard'
  | 'media'
  | 'classroom'
  | 'article'
  | 'carousel'
  | 'publishing';

export type SchoolLevel = 'SD' | 'MI';
export type GradeLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type LearningFocus = 'Literasi' | 'Numerasi' | 'Karakter';

export type MediaType =
  | 'Slide Interaktif PID'
  | 'Kartu Baca & Flashcard Digital'
  | 'Lembar Kerja Interaktif'
  | 'Kuis Formatif Digital'
  | 'Simulasi Visual Numerasi'
  | 'Cerita Bergambar Kontekstual';

export interface PeerReviewItem {
  id: string;
  criterion: string;
  checked: boolean;
  notes: string;
}

export interface MediaResourceLink {
  id: string;
  label: string;
  url: string;
  category: 'Media' | 'Artikel' | 'Carousel' | 'Kuis' | 'Referensi';
  notes: string;
}

export interface MediaTemplateBlock {
  id: string;
  section: string;
  heading: string;
  body: string;
  teacherNote: string;
}

export interface LearningMediaData {
  title: string;
  schoolLevel: SchoolLevel;
  grade: GradeLevel;
  focuses: LearningFocus[];
  subjectTopic: string;
  learningObjective: string;
  studentDifficulties: string;
  mediaType: MediaType;
  classroomStrategy: string;
  offlineAlternative: string;
  inclusiveAdaptation: string;
  pelitaLobarLink: string;
  bsanLink: string;
  rtcfPrompt: string;
  aiPastedResult: string;
  aiReviewedNotes: string;
  aiResultSavedAt: string | null;
  templateName: 'Aktivitas Terbimbing' | 'Eksplorasi PID' | 'Kartu Belajar';
  templateBlocks: MediaTemplateBlock[];
  peerReviewChecklist: PeerReviewItem[];
  savedLinks: MediaResourceLink[];
}

export interface ClaimVerificationItem {
  id: string;
  claim: string;
  evidenceSource: string;
  verifiedByTeacher: boolean;
}

export interface ArticleData {
  workingTitle: string;
  problem: string;
  action: string;
  result: string;
  reflection: string;
  supportingMaterials: string;
  generatedPrompt: string;
  aiPastedDraft: string;
  editorText: string;
  aiResultSavedAt: string | null;
  claimVerifications: ClaimVerificationItem[];
}

export type CarouselTemplateId = 'navy-editorial' | 'clean-blue' | 'warm-accent' | 'minimal-grid';
export type CarouselFontId = 'Plus Jakarta Sans' | 'Georgia' | 'IBM Plex Mono';
export type CarouselSlideRole =
  | 'Judul'
  | 'Masalah'
  | 'Aksi 1'
  | 'Aksi 2'
  | 'Hasil'
  | 'Refleksi'
  | 'Penutup';

export interface CarouselSlide {
  id: string;
  role: CarouselSlideRole;
  title: string;
  body: string;
  footerNote: string;
  imageDataUrl: string | null;
  imageLayout: 'none' | 'top' | 'bottom' | 'background';
  textAlign: 'left' | 'center';
}

export interface CarouselData {
  width: 1080;
  height: 1350;
  templateId: CarouselTemplateId;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: CarouselFontId;
  titleFontSize: number;
  bodyFontSize: number;
  slides: CarouselSlide[];
}

export interface PublishingChecklistItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface PengimbasanPlan {
  targetAudience: string;
  sessionFormat: string;
  keyTakeaways: string;
  practiceAgenda: string;
  offlineHandoutNotes: string;
}

export interface PublishingData {
  teacherName: string;
  schoolName: string;
  district: string;
  googleSiteUrl: string;
  sitePublishedConfirmedByTeacher: boolean;
  selfReportSubmittedByTeacher: boolean;
  siteSummary: string;
  resourceLinks: MediaResourceLink[];
  safetyChecklist: PublishingChecklistItem[];
  pengimbasan: PengimbasanPlan;
}

export interface ChildProtectionChecklist {
  noPersonalStudentData: boolean;
  photoVideoConsentObtained: boolean;
  noSensitiveInfo: boolean;
  visualAppropriatenessChecked: boolean;
  claimsAccuracyVerified: boolean;
  responsibleAiUsageChecked: boolean;
  humanFinalConfirmation: boolean;
  confirmedByName: string;
  confirmedAt: string | null;
}

export interface StudioProject {
  id: string;
  name: string;
  teacherName: string;
  schoolName: string;
  isSampleIllustrative: boolean;
  createdAt: string;
  updatedAt: string;
  lastVisitedModule: StudioModuleId;
  learningMedia: LearningMediaData;
  interactiveClassroom?: InteractiveClassroomData;
  article: ArticleData;
  carousel: CarouselData;
  publishing: PublishingData;
  childProtection: ChildProtectionChecklist;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  source: 'Digital Teacher Studio';
  projects: StudioProject[];
}

export type ClassroomToolId =
  | 'whiteboard'
  | 'fractions'
  | 'counting'
  | 'shapes'
  | 'flashcards'
  | 'matching'
  | 'wordbuilder'
  | 'quiz'
  | 'randomizer'
  | 'timer';

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  category: string;
}

export interface MatchingPairItem {
  id: string;
  left: string;
  right: string;
}

export interface WordBuilderItem {
  word: string;
  hint: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface InteractiveClassroomData {
  syncedFromSignature: string;
  syncedAt: string | null;
  syncSource: 'default' | 'lk1-local' | 'lk1-ai';
  recommendedTool: ClassroomToolId;
  lessonSummary: string;
  whiteboardPrompt: string;
  flashcards: FlashcardItem[];
  matchingPairs: MatchingPairItem[];
  wordBuilderItems: WordBuilderItem[];
  quizQuestions: QuizQuestion[];
  countingPreset: {
    op: '+' | '-' | '×';
    a: number;
    b: number;
    storyContext: string;
  };
  fractionPreset: {
    numA: number;
    denA: number;
    numB: number;
    denB: number;
    storyContext: string;
  };
  highlightedShapeId: string | null;
  timerDefaultMinutes: number;
}
