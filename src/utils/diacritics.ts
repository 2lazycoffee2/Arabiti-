/* ──────────────────────────────────────────────────────────────────────────
   Table des signes de vocalisation, séparée du composant pour que le
   rafraîchissement à chaud de React continue de fonctionner.
────────────────────────────────────────────────────────────────────────── */

export const PORTEUR = '\u25CC';

/** Signes reconnus, avec leur nom et ce qu'ils font entendre. */
export const MARKS: Record<string, { nom: string; arabe: string; son: string; faitDe?: string }> = {
  '\u064E': { nom: 'Fatḥa', arabe: 'فَتْحَة', son: 'a bref' },
  '\u064F': { nom: 'Ḍamma', arabe: 'ضَمَّة', son: 'ou bref' },
  '\u0650': { nom: 'Kasra', arabe: 'كَسْرَة', son: 'i bref' },
  '\u0652': { nom: 'Sukūn', arabe: 'سُكُون', son: 'aucune voyelle' },
  '\u0651': { nom: 'Shadda', arabe: 'شَدَّة', son: 'consonne doublée' },
  // `faitDe` : le signe simple que le tanwīn redouble.
  '\u064B': { nom: 'Fatḥatān', arabe: 'تَنْوِين فَتْح', son: 'an final', faitDe: '\u064E' },
  '\u064C': { nom: 'Ḍammatān', arabe: 'تَنْوِين ضَمّ', son: 'oun final', faitDe: '\u064F' },
  '\u064D': { nom: 'Kasratān', arabe: 'تَنْوِين كَسْر', son: 'in final', faitDe: '\u0650' },
};

export const isDiacriticMark = (ch: string) => ch in MARKS;

