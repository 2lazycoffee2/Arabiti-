/** Une entrée de `alphabet.json` : lettre, signe vocalique ou ligature. */
export type AlphabetEntry = {
  id: string;
  category: 'lettres' | 'signes' | 'longues' | 'speciales';
  letter: string;
  name: string;
  /** Nom en arabe : c'est ce que l'audio prononce. */
  nameArabic: string;
  /** Le son, en deux mots. Sert de réponse dans les jeux : jamais deux fois le même. */
  sound: string;
  /** Notation latine, dans la convention de `utils/arabic`. */
  roman: string;
  /** Comment le prononcer ou le lire. */
  how: string;
  /** Isolée, au début, au milieu, à la fin. */
  forms?: [string, string, string, string];
  example: { arabic: string; translation: string };
};
