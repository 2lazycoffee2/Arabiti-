/* ──────────────────────────────────────────────────────────────────────────
   Comparaison de deux graphies arabes, pour les exercices de saisie.

   Une comparaison stricte serait décourageante : l'arabe réel s'écrit sans
   voyelles, et un débutant hésite légitimement sur le support de la hamza.
   On distingue donc ce qui est une vraie faute de ce qui n'en est pas une,
   et on explique la nuance plutôt que de sanctionner.
────────────────────────────────────────────────────────────────────────── */

import { stripTashkeel } from './arabic';

const TATWEEL = /\u0640/g;
const HARAKAT = /[\u064B-\u0652\u0670]/;

/** Met la chaîne sous une forme comparable : NFC, sans tatwīl ni espaces en trop. */
const clean = (text: string) =>
  text.normalize('NFC').replace(TATWEEL, '').replace(/\s+/g, ' ').trim();

/** Ramène les variantes de l'alif et du yāʾ à une forme unique. */
const flattenCarriers = (text: string) =>
  text
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627') // أ إ آ ٱ → ا
    .replace(/\u0649/g, '\u064A'); // ى → ي

export type MatchLevel =
  /** Identique au caractère près, voyelles comprises. */
  | 'exact'
  /** Bonnes lettres, voyelles absentes ou partielles — accepté. */
  | 'skeleton'
  /** Bonnes lettres, mais un support de hamza ou un ى/ي différent — accepté. */
  | 'carrier'
  /** Confusion ة / ه en finale — refusé, car le sens change. */
  | 'taa-marbuta'
  /** Faute de lettres. */
  | 'wrong';

export type Comparison = {
  level: MatchLevel;
  /** L'exercice doit-il être compté juste ? */
  accepted: boolean;
  /** Remarque à montrer à l'étudiant, ou null si la réponse est parfaite. */
  note: string | null;
};

/**
 * Compare la saisie de l'étudiant à la forme attendue.
 *
 * Les voyelles manquantes sont acceptées : c'est ainsi que l'arabe s'écrit
 * au quotidien. Les voyelles *fausses*, en revanche, sont une erreur.
 */
export function compareArabic(given: string, expected: string): Comparison {
  const a = clean(given);
  const b = clean(expected);

  if (!a) {
    return { level: 'wrong', accepted: false, note: 'Rien n’a été écrit.' };
  }

  if (a === b) {
    return { level: 'exact', accepted: true, note: null };
  }

  const aBare = stripTashkeel(a);
  const bBare = stripTashkeel(b);

  if (aBare === bBare) {
    // Mêmes lettres. Reste à savoir si les voyelles sont absentes ou fausses.
    const givenHasHarakat = HARAKAT.test(a);
    if (!givenHasHarakat) {
      return {
        level: 'skeleton',
        accepted: true,
        note: 'Les lettres sont justes. C’est d’ailleurs ainsi qu’on écrit l’arabe au quotidien — les voyelles ne se notent que dans les textes d’apprentissage.',
      };
    }
    return {
      level: 'skeleton',
      accepted: true,
      note: 'Les lettres sont justes, mais une voyelle diffère de la forme attendue.',
    };
  }

  // ة et ه se ressemblent mais ne sont pas interchangeables.
  if (aBare.replace(/\u0629$/, '\u0647') === bBare.replace(/\u0629$/, '\u0647')) {
    const expectedTaa = bBare.endsWith('\u0629');
    return {
      level: 'taa-marbuta',
      accepted: false,
      note: expectedTaa
        ? 'Le mot se termine par une Tāʾ Marbūṭa (ة), pas par un ه : c’est la marque du féminin.'
        : 'Le mot se termine par un ه ordinaire, pas par une Tāʾ Marbūṭa (ة).',
    };
  }

  if (flattenCarriers(aBare) === flattenCarriers(bBare)) {
    return {
      level: 'carrier',
      accepted: true,
      note: 'Les lettres sont bonnes. Seul le support diffère (أ / إ / آ / ا, ou ى / ي) — un détail d’orthographe à mémoriser avec le mot.',
    };
  }

  return { level: 'wrong', accepted: false, note: null };
}

/* ─── Découpage en lettres ─────────────────────────────────────────────── */

export type LetterTile = {
  /** La lettre avec ses signes, telle qu'elle sera réassemblée. */
  full: string;
  /** La lettre nue, pour l'affichage sur la tuile. */
  bare: string;
};

/**
 * Découpe un mot en tuiles « lettre + ses signes ».
 *
 * Sert aux exercices de construction : chaque tuile montre la lettre isolée,
 * et c'est en les assemblant que l'étudiant voit apparaître les formes liées.
 */
export function splitLetters(word: string): LetterTile[] {
  const text = clean(word);
  const tiles: LetterTile[] = [];
  for (const ch of text) {
    if (ch === ' ') continue;
    if (HARAKAT.test(ch) || /[\u0610-\u061A\u0651]/.test(ch)) {
      // Signe vocalique : il appartient à la lettre précédente.
      if (tiles.length) tiles[tiles.length - 1].full += ch;
      continue;
    }
    tiles.push({ full: ch, bare: ch });
  }
  return tiles;
}

/** Recompose un mot à partir de tuiles. */
export const joinLetters = (tiles: LetterTile[]) => tiles.map((t) => t.full).join('');
