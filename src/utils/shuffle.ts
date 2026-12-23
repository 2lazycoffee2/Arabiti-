/** Générateur pseudo-aléatoire déterministe : une même graine donne toujours
 *  la même suite, pour que rien ne bouge d'un rendu à l'autre. */
export function seededRandom(seed: number): () => number {
  let state = (seed * 1_103_515_245 + 12_345) >>> 0;
  return () => {
    state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return (state >>> 0) / 4_294_967_296;
  };
}

/** Mélange sans modifier le tableau source. */
export function shuffled<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  const rand = seededRandom(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
