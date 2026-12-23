import type { GlyphName } from '../utils/glyphTable';

/** Les thèmes du lexique, dans l'ordre où on les rencontre dans le cours. */
export const THEMES: { id: string; label: string; glyph: GlyphName }[] = [
  { id: 'saluer', label: 'Saluer, se présenter', glyph: 'greet' },
  { id: 'outils', label: 'Mots-outils', glyph: 'brick' },
  { id: 'nombres', label: 'Nombres et mesures', glyph: 'numbers' },
  { id: 'temps', label: 'Le temps, les dates', glyph: 'hourglass' },
  { id: 'pays', label: 'Pays et villes', glyph: 'globe' },
  { id: 'famille', label: 'Famille, personnes', glyph: 'family' },
  { id: 'corps', label: 'Corps et santé', glyph: 'body' },
  { id: 'caractere', label: 'Caractère, émotions', glyph: 'face' },
  { id: 'maison', label: 'Maison', glyph: 'house' },
  { id: 'objets', label: 'Objets', glyph: 'box' },
  { id: 'nourriture', label: 'Nourriture', glyph: 'bowl' },
  { id: 'vetements', label: 'Vêtements, couleurs', glyph: 'shirt' },
  { id: 'ville', label: 'En ville', glyph: 'arch' },
  { id: 'transports', label: 'Transports, voyages', glyph: 'car' },
  { id: 'nature', label: 'Nature et météo', glyph: 'leaf' },
  { id: 'animaux', label: 'Animaux', glyph: 'bird' },
  { id: 'ecole', label: 'École et savoir', glyph: 'book' },
  { id: 'travail', label: 'Travail et argent', glyph: 'case' },
  { id: 'medias', label: 'Médias, internet', glyph: 'screen' },
  { id: 'societe', label: 'Société', glyph: 'columns' },
  { id: 'loisirs', label: 'Loisirs et culture', glyph: 'ball' },
  { id: 'adjectifs', label: 'Adjectifs', glyph: 'palette' },
  { id: 'v-quotidien', label: 'Verbes du quotidien', glyph: 'sun' },
  { id: 'v-mouvement', label: 'Verbes de mouvement', glyph: 'path' },
  { id: 'v-action', label: 'Verbes d’action', glyph: 'tool' },
  { id: 'v-parole', label: 'Dire, penser, sentir', glyph: 'speech' },
];

export const themeOf = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[1];
