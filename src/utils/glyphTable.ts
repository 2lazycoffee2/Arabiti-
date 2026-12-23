import * as G from '../components/Glyph';

export const GLYPHS = {
  seed: G.GlyphSeed, path: G.GlyphPath, compass: G.GlyphCompass, summit: G.GlyphSummit,
  book: G.GlyphBook, script: G.GlyphScript, facet: G.GlyphFacet, lattice: G.GlyphLattice,
  weave: G.GlyphWeave, target: G.GlyphTarget, flame: G.GlyphFlame, bolt: G.GlyphBolt,
  crescent: G.GlyphCrescent,
  spark: G.GlyphSpark, brick: G.GlyphBrick, cup: G.GlyphCup, palette: G.GlyphPalette,
  heart: G.GlyphHeart, family: G.GlyphFamily, arch: G.GlyphArch, leaf: G.GlyphLeaf,
  numbers: G.GlyphNumbers, bowl: G.GlyphBowl, box: G.GlyphBox, people: G.GlyphPeople,
  greet: G.GlyphGreet, question: G.GlyphQuestion, hand: G.GlyphHand,
  hourglass: G.GlyphHourglass, car: G.GlyphCar, verb: G.GlyphVerb, shirt: G.GlyphShirt,
  past: G.GlyphPast, present: G.GlyphPresent, future: G.GlyphFuture,
  imperative: G.GlyphImperative,
} as const;

export type GlyphName = keyof typeof GLYPHS;

