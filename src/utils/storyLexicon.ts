import vocabulary from '../data/vocabulary.json';
import stories from '../data/stories.json';

/* ──────────────────────────────────────────────────────────────────────────
   Lien entre les histoires et le vocabulaire.

   Les textes suivis étaient jusqu'ici coupés du reste : on pouvait lire
   vingt histoires sans qu'un seul mot entre dans la file de révision. Or
   lire un mot en contexte est précisément le moment où il s'ancre — c'est
   le seul endroit de l'app où le mot a un sens plutôt qu'une traduction.

   Rattacher une forme fléchie à sa fiche n'est pas trivial en arabe : le
   texte écrit الكِتَاب, وَبَيْت, لِلْمَدْرَسَة là où la fiche dit كِتَاب, بَيْت,
   مَدْرَسَة. On retire donc l'article et les proclitiques avant de comparer.
   C'est volontairement grossier : l'objectif est de rattraper la majorité
   des cas, pas de faire de l'analyse morphologique.
────────────────────────────────────────────────────────────────────────── */

type Mot = { id: string; arabic: string };
type Segment = { arabic?: string };
type Histoire = { id: string; segments?: Segment[] };

/** Squelette consonantique : sans voyelles, sans tatwīl, hamzas unifiées. */
const squelette = (mot: string) =>
  mot
    .normalize('NFC')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/[^\u0621-\u064A]/g, '');

/** Formes sous lesquelles un mot du texte peut renvoyer à une fiche. */
function candidats(forme: string): string[] {
  const out = [forme];
  // Article défini, seul ou précédé d'une préposition collée.
  out.push(forme.replace(/^(?:[وفبكل]?ال|لل)/, ''));
  // Conjonction ou préposition d'une seule lettre.
  out.push(forme.replace(/^[وفبكلس]/, ''));
  // Ta marbuta écrite en ha finale, fréquent dans les textes non vocalisés.
  out.push(forme.replace(/ه$/, 'ة'), forme.replace(/ة$/, 'ه'));
  // Alef de l'accusatif : دَجَاجًا s'écrit دجاجا une fois les voyelles ôtées,
  // et ne rejoignait donc pas la fiche دجاج. C'est le cas le plus fréquent
  // dans un texte vocalisé, où presque tout complément est à l'accusatif.
  out.push(forme.replace(/ا$/, ''));
  // Article et accusatif cumulés.
  out.push(forme.replace(/^(?:[وفبكل]?ال|لل)/, '').replace(/ا$/, ''));
  return [...new Set(out)].filter((f) => f.length >= 2);
}

const parSquelette = new Map<string, string>();
for (const m of vocabulary as Mot[]) parSquelette.set(squelette(m.arabic), m.id);

/** Identifiants de vocabulaire présents dans une histoire. */
function lexiqueDe(histoire: Histoire): string[] {
  const vus = new Set<string>();
  for (const seg of histoire.segments ?? []) {
    for (const brut of (seg.arabic ?? '').split(/\s+/)) {
      const forme = squelette(brut);
      if (forme.length < 2) continue;
      for (const c of candidats(forme)) {
        const id = parSquelette.get(c);
        if (id) { vus.add(id); break; }
      }
    }
  }
  return [...vus];
}

/** Table figée une fois pour toutes : histoire → mots de vocabulaire. */
export const STORY_LEXICON: Record<string, string[]> = Object.fromEntries(
  (stories as Histoire[]).map((h) => [h.id, lexiqueDe(h)]),
);

/** Combien de fois chaque mot du vocabulaire revient dans l'ensemble des textes. */
export const WORD_EXPOSURE: Record<string, number> = (() => {
  const n: Record<string, number> = {};
  for (const ids of Object.values(STORY_LEXICON)) for (const id of ids) n[id] = (n[id] ?? 0) + 1;
  return n;
})();
