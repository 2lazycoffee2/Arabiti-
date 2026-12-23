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

export type Exercise =
  | QcmExercise | FillExercise | OrderExercise | MatchExercise
  | BuildExercise | WriteExercise;

export type Lesson = {
  id: string;
  category: string;
  title: string;
  description: string;
  content: string;
  exercises?: Exercise[];
};

export type ExerciseKind = 'qcm' | 'fill' | 'order' | 'match' | 'build' | 'write';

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
};
