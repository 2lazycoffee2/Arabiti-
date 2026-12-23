/** Une entrée du fichier alphabet.json : lettre, signe vocalique ou ligature. */
export type AlphabetEntry = {
  id: string;
  name: string;
  /** Nom de la lettre en arabe : c'est ce que l'audio prononce. */
  nameArabic: string;
  letter: string;
  isolated: string;
  initial: string;
  medial: string;
  final: string;
  /** Description du son, en français. */
  pronunciation: string;
  /** Notation latine, dans la convention de `utils/arabic`. */
  transliteration: string;
  type: string;
  category: 'Lettres' | 'Tashkeel' | 'Voyelles Longues' | 'Lettres spéciales' | string;
  description?: string;
  example?: string;
};
