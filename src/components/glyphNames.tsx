import { GLYPHS, type GlyphName } from '../utils/glyphTable';

/** Rend le pictogramme nommé, ou rien si le nom est inconnu. */
export const Glyph = ({ name, size = 20 }: { name: GlyphName; size?: number }) => {
  const C = GLYPHS[name];
  return C ? <C size={size} /> : null;
};
