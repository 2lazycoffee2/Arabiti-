import type { Level } from './lesson';

/** Une fiche du lexique. */
export type Word = {
  id: string;
  arabic: string;
  translation: string;
  /** Identifiant de thème, voir `data/themes.ts`. */
  category: string;
  level: Level;
  /** Pluriel, pour un nom ou un adjectif. */
  plural?: string;
  /** Présent (il…), pour un verbe. */
  present?: string;
  /** Féminin, quand il ne se forme pas en ajoutant ة. */
  feminine?: string;
};
