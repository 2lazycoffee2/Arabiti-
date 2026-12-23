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
      titre: 'Le signe ʾ',
      detail: 'il marque toujours la hamza.',
    },
  },
  {
    test: /ʿ/,
    note: {
      titre: 'Le signe ʿ',
      detail: 'il marque toujours le ʿayn. Il est tourné à l’inverse de celui de la hamza, ʾ.',
    },
  },
  {
    test: /[āīū]/,
    note: {
      titre: 'Le trait au-dessus',
      detail: 'il marque une voyelle longue.',
    },
  },
  {
    test: /[ḥṣḍṭẓ]/,
    note: {
      titre: 'Le point au-dessous',
      detail: 'il distingue une consonne emphatique, ou soufflée dans le cas de ḥ, de sa voisine ordinaire.',
    },
  },
  {
    test: /[ṯḏšġ]|th|dh|sh|gh|kh/,
    note: {
      titre: 'Deux lettres',
      detail: 'elles ne notent qu’un seul son.',
    },
  },
];

/** Explication de la notation, ou rien si elle n'appelle aucun commentaire. */
export function romanNote(translit: string): Note | null {
  return NOTES.find((n) => n.test.test(translit))?.note ?? null;
}
