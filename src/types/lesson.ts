/* Schéma des leçons et des exercices.
   Les anciennes leçons ne contenaient que des QCM : beaucoup portaient sur le
   texte de la leçon (« combien de lettres rebelles ? ») plutôt que sur la
   langue elle-même. Les types ci-dessous permettent de demander à l'étudiant
   de *produire* quelque chose. */

export type ExerciseBase = {
  /** Consigne affichée en haut de la carte. */
  question: string;
  /** Pourquoi la réponse est celle-là. Affichée après validation. */
  explanation?: string;
};

/** Choix multiple classique. */
export type QcmExercise = ExerciseBase & {
  type?: 'qcm';
  options: string[];
  answer: string;
};

/** Phrase à trou : le contexte force à appliquer la règle. */
export type FillExercise = ExerciseBase & {
  type: 'fill';
  /** Phrase contenant `___` à l'emplacement du mot manquant. */
  sentence: string;
  /** Traduction de la phrase complète, affichée comme indice. */
  hint?: string;
  options: string[];
  answer: string;
};

/** Remise en ordre : teste l'ordre des mots (nom + adjectif, iḍāfa…). */
export type OrderExercise = ExerciseBase & {
  type: 'order';
  /** Jetons proposés, dans le désordre. */
  tokens: string[];
  /** La bonne séquence, de droite à gauche comme on lit l'arabe. */
  answer: string[];
  hint?: string;
};

/** Association arabe ↔ français. */
export type MatchExercise = ExerciseBase & {
  type: 'match';
  /** Paires `[arabe, français]`. */
  pairs: [string, string][];
};

/** Construction d'un mot à partir de ses lettres isolées. */
export type BuildExercise = ExerciseBase & {
  type: 'build';
  /** Le mot à reconstituer, vocalisé. */
  word: string;
  /** Sens du mot, montré comme consigne. */
  meaning: string;
};

/** Saisie libre au clavier arabe : le seul exercice de vraie production. */
export type WriteExercise = ExerciseBase & {
  type: 'write';
  /** Ce qu'il faut écrire, vocalisé. */
  answer: string;
  /** L'invite en français. */
  prompt: string;
  /** Première lettre offerte, pour débloquer. */
  starter?: string;
};

/**
 * Écoute : la phrase est jouée, son texte est caché.
 *
 * C'était le trou le plus net du dispositif. L'audio existait partout, mais
 * on ne l'entendait jamais sans voir l'écrit en même temps — autrement dit
 * on vérifiait une lecture, jamais une compréhension. Ici le son est la
 * seule source : l'élève peut réécouter autant qu'il veut, et ne découvre
 * le texte qu'une fois sa réponse donnée.
 */
export type ListenExercise = ExerciseBase & {
  type: 'listen';
  /** La phrase jouée, vocalisée. Révélée après la réponse. */
  audio: string;
  /** Ce qu'on demande : soit reconnaître le texte, soit le comprendre. */
  options: string[];
  answer: string;
  /** Traduction, montrée avec le texte après la réponse. */
  meaning?: string;
};

/**
 * Transformation : appliquer une règle à une forme donnée.
 *
 * Le pont qui manquait entre reconnaître une règle et s'en servir. Un QCM
 * sur le pluriel vérifie qu'on sait l'identifier ; produire le pluriel
 * vérifie qu'on sait le former.
 */
export type TransformExercise = ExerciseBase & {
  type: 'transform';
  /** La forme de départ, vocalisée. */
  source: string;
  /** Ce qu'il faut en faire : « au pluriel », « au passé »… */
  instruction: string;
  /** La forme attendue, vocalisée. */
  answer: string;
  /** Sens de la forme de départ, pour lever l'ambiguïté. */
  meaning?: string;
};

export type Exercise =
  | QcmExercise | FillExercise | OrderExercise | MatchExercise
  | BuildExercise | WriteExercise | ListenExercise | TransformExercise;

export type Lesson = {
  id: string;
  category: string;
  title: string;
  description: string;
  content: string;
  exercises?: Exercise[];
};

export type ExerciseKind =
  | 'qcm' | 'fill' | 'order' | 'match' | 'build' | 'write' | 'listen' | 'transform';

export const exerciseType = (ex: Exercise): ExerciseKind =>
  ('type' in ex && ex.type ? ex.type : 'qcm');

/** Libellé court du type, pour les récapitulatifs. */
export const EXERCISE_LABEL: Record<ExerciseKind, string> = {
  qcm: 'Choix multiple',
  fill: 'Phrase à trou',
  order: 'Remise en ordre',
  match: 'Association',
  build: 'Construction du mot',
  write: 'Écriture',
  listen: 'Écoute',
  transform: 'Transformation',
};
