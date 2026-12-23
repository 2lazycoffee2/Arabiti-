/* ──────────────────────────────────────────────────────────────────────────
   Ce que veulent dire les signes de la romanisation.

   Afficher « noté ʾ » pour la hamza n'apprend rien : l'élève voit une
   apostrophe et ne sait ni laquelle, ni pourquoi. Or la convention est
   régulière — un trait pour la longueur, un point pour l'emphase, deux
   apostrophes opposées pour les deux occlusives de gorge — et cette
   régularité est justement ce qu'il faut transmettre.
────────────────────────────────────────────────────────────────────────── */

type Note = { titre: string; detail: string };

const NOTES: { test: RegExp; note: Note }[] = [
  {
    test: /ʾ/,
    note: {
      titre: 'apostrophe tournée à droite',
      detail: 'Marque la hamza, le coup de glotte — l’arrêt du souffle au début de « un âne ».',
    },
  },
  {
    test: /ʿ/,
    note: {
      titre: 'apostrophe tournée à gauche',
      detail: 'Marque le ʿayn, une friction au fond de la gorge. C’est l’inverse exact du signe de la hamza : ne les confondez pas.',
    },
  },
  {
    test: /[āīū]/,
    note: {
      titre: 'trait au-dessus',
      detail: 'Voyelle longue : elle dure environ deux fois la brève correspondante.',
    },
  },
  {
    test: /[ḥṣḍṭẓ]/,
    note: {
      titre: 'point souscrit',
      detail: 'Consonne emphatique ou de gorge : la langue recule et la voyelle voisine s’assombrit.',
    },
  },
  {
    test: /[ṯḏšġ]|th|dh|sh|gh|kh/,
    note: {
      titre: 'digramme',
      detail: 'Deux lettres pour un seul son, qui n’existe pas tel quel en français.',
    },
  },
];

/** Explication de la notation, ou rien si elle n'appelle aucun commentaire. */
export function romanNote(translit: string): Note | null {
  return NOTES.find((n) => n.test.test(translit))?.note ?? null;
}
