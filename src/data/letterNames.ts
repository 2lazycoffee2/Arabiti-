import alphabet from './alphabet.json';

/** Nom arabe de chaque lettre : c'est lui qu'on lit quand une lettre est seule. */
export const LETTER_NAMES: Record<string, string | undefined> = Object.fromEntries(
  alphabet.filter((l) => l.category === 'lettres').map((l) => [l.letter, l.nameArabic]),
);
