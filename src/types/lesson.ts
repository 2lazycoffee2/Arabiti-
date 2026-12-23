/* Schéma du cours, des leçons et des exercices.

   Les exercices sont partagés entre les leçons et les examens : une carte ne
   sait pas dans lequel des deux elle s'affiche, elle montre une question,
   recueille une réponse, et révèle la correction quand on le lui demande. */

export type Level = 'A1' | 'A2' | 'B1';

export const LEVELS: Level[] = ['A1', 'A2', 'B1'];

/** Un texte à lire, sur lequel portent une ou plusieurs questions. */
export type Passage = {
  /** Le texte, vocalisé. */
  arabic: string;
  translation: string;
  /** Présenté sans voyelles, comme dans un journal, jusqu'à la réponse. */
  bare?: boolean;
};

export type ExerciseBase = {
  /** Consigne affichée en haut de la carte. */
  question: string;
  /** Pourquoi la réponse est celle-là. Affichée après validation. */
  explanation?: string;
  /** Clé du texte (voir `Lesson.texts`) auquel la question se rapporte. */
  text?: string;
};

/** Choix multiple. */
export type QcmExercise = ExerciseBase & {
  type: 'qcm';
  options: string[];
  answer: string;
};

/** Phrase à trou : le contexte force à appliquer la règle. */
export type FillExercise = ExerciseBase & {
  type: 'fill';
  /** Phrase contenant `___` à l'emplacement du mot manquant. */
  sentence: string;
  hint?: string;
  /** La phrase entière, à écouter : c'est elle qui donne le mot. */
  audio?: string;
  meaning?: string;
  options: string[];
  answer: string;
};

/** Remise en ordre. */
export type OrderExercise = ExerciseBase & {
  type: 'order';
  /** Jetons proposés. Il peut y en avoir plus que nécessaire. */
  tokens: string[];
  /** La bonne séquence, dans l'ordre de lecture. */
  answer: string[];
  /** La phrase à écouter, quand c'est elle qui fixe l'ordre. */
  audio?: string;
  meaning?: string;
};

/** Association de paires. */
export type MatchExercise = ExerciseBase & {
  type: 'match';
  pairs: [string, string][];
};

/** Construction d'un mot à partir de ses lettres isolées. */
export type BuildExercise = ExerciseBase & {
  type: 'build';
  word: string;
  meaning: string;
};

/** Traduction vers l'arabe, au clavier. */
export type WriteExercise = ExerciseBase & {
  type: 'write';
  answer: string;
  /** L'invite en français. */
  prompt: string;
  /** Autres réponses recevables. */
  accept?: string[];
};

/** Écoute : la phrase est jouée, son texte reste caché jusqu'à la réponse. */
export type ListenExercise = ExerciseBase & {
  type: 'listen';
  /** Ce qui est joué. `{أ}` et `{ب}` y ouvrent les répliques d'un dialogue. */
  audio: string;
  options: string[];
  answer: string;
  meaning?: string;
};

/** Transformation : appliquer une règle à une forme donnée. */
export type TransformExercise = ExerciseBase & {
  type: 'transform';
  source: string;
  /** Ce qu'il faut en faire : « Mettez au pluriel »… */
  instruction: string;
  answer: string;
  meaning?: string;
  accept?: string[];
};

/** Dictée : écrire ce que l'on entend. */
export type DictationExercise = ExerciseBase & {
  type: 'dictation';
  audio: string;
  answer: string;
  meaning?: string;
  accept?: string[];
};

export type Exercise =
  | QcmExercise | FillExercise | OrderExercise | MatchExercise | BuildExercise
  | WriteExercise | ListenExercise | TransformExercise | DictationExercise;

/**
 * Réponse donnée par l'élève : l'option choisie ou le texte écrit, la suite
 * des jetons posés, ou les paires associées.
 */
export type Answer = string | string[] | Record<string, string>;

/* ─── Leçons ───────────────────────────────────────────────────────────── */

export type Lesson = {
  id: string;
  unit: string;
  title: string;
  description: string;
  content: string;
  texts?: Record<string, Passage>;
  exercises: Exercise[];
};

/** Ce que le sommaire a besoin de savoir d'une leçon, sans la charger. */
export type LessonSummary = {
  id: string;
  title: string;
  description: string;
  exercises: number;
};

export type Unit = {
  id: string;
  title: string;
  description: string;
  lessons: LessonSummary[];
};

export type CourseLevel = { level: Level; units: Unit[] };
