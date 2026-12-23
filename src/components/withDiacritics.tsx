import { Diacritic } from './Diacritic';
import { MARKS } from '../utils/diacritics';

/* ──────────────────────────────────────────────────────────────────────────
   Les leçons écrivent les signes en ligne, tantôt sur une tatwīl (ـَ),
   tantôt déjà sur un cercle pointillé (◌َ), tantôt nus entre parenthèses.
   Cette fonction ramène les trois formes au même affichage, pour qu'un
   signe ait la même apparence dans un cours et dans l'exercice qui le teste.
────────────────────────────────────────────────────────────────────────── */

const MARQUES = Object.keys(MARKS).join('');
// Un signe porté par une tatwīl, par un cercle pointillé, ou seul.
const EN_LIGNE = new RegExp(`[\u0640\u25CC]?([${MARQUES}])`, 'gu');

/** Découpe un texte en morceaux, les signes isolés devenant des composants. */
export function withDiacritics(text: string, size: 'sm' | 'md' = 'sm') {
  const out: (string | { mark: string })[] = [];
  let last = 0;
  for (const m of text.matchAll(EN_LIGNE)) {
    const i = m.index ?? 0;
    // Une marque qui suit une vraie lettre fait partie d'un mot : on n'y touche pas.
    const avant = text[i - 1];
    if (avant && /[\u0621-\u064A]/.test(avant)) continue;
    if (i > last) out.push(text.slice(last, i));
    out.push({ mark: m[1] });
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  if (!out.some((p) => typeof p !== 'string')) return null;
  return out.map((p, k) =>
    typeof p === 'string' ? p : <Diacritic key={k} mark={p.mark} size={size} />,
  );
}

