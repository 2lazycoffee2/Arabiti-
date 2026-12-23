/** Le cercle pointillé, support d'un signe montré sans lettre. */
export const PORTEUR = '\u25CC';

/** Signes de vocalisation. `double` : le signe simple qu'un tanwīn redouble. */
export const MARKS: Record<string, { nom: string; double?: string }> = {
  '\u064E': { nom: 'fatḥa' },
  '\u064F': { nom: 'ḍamma' },
  '\u0650': { nom: 'kasra' },
  '\u0652': { nom: 'sukūn' },
  '\u0651': { nom: 'shadda' },
  '\u064B': { nom: 'fatḥatān', double: '\u064E' },
  '\u064C': { nom: 'ḍammatān', double: '\u064F' },
  '\u064D': { nom: 'kasratān', double: '\u0650' },
};
