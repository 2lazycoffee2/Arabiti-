import type { Answer } from '../../types/lesson';

/** Compteur d'écoutes d'un examen. Absent dans une leçon, où l'on réécoute à volonté. */
export type PlayLimit = { used: number; max: number; onPlay: () => void };

/**
 * Contrat commun à toutes les cartes. Une carte ne garde aucune réponse pour
 * elle : c'est ce qui permet à l'examen de revenir en arrière, et à la leçon
 * de corriger sur-le-champ.
 */
export type CardProps<E> = {
  exercise: E;
  answer: Answer | null;
  onAnswer: (answer: Answer | null) => void;
  /** Montre la correction et verrouille la carte. */
  revealed: boolean;
  /** Graine du mélange : constante tant que la question est la même. */
  seed: number;
  /** Validation au clavier, quand l'écran en propose une. */
  onSubmit?: () => void;
  playLimit?: PlayLimit;
};
