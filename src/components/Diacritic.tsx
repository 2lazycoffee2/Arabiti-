import type { CSSProperties } from 'react';
import { MARKS, PORTEUR } from '../utils/diacritics';

/* ──────────────────────────────────────────────────────────────────────────
   Affichage d'un signe de vocalisation.

   Un ḥaraka n'existe pas seul : c'est une marque qui se pose sur une
   consonne. L'écrire nu donne un caractère sans support, que les polices
   placent n'importe où. La convention est le cercle pointillé U+25CC, le
   « support vide » : on voit la marque exactement là où elle se posera.

   Le cas du tanwīn mérite un mot. « Ḍammatān » veut dire « deux ḍamma »,
   mais aucune police ne les dessine séparées : Noto, Amiri, Scheherazade,
   Lateef et Harmattan les soudent toutes en une ḍamma prolongée d'une
   seconde boucle. On lit donc « une ḍamma avec une fioriture », et le nom
   ne colle plus au dessin.
   Inventer un glyphe à deux ḍamma distinctes réglerait l'affichage et
   tromperait l'élève, qui ne le retrouverait dans aucun livre. On garde
   le tracé réel et on montre la décomposition à côté.
────────────────────────────────────────────────────────────────────────── */

type Props = {
  /** Le signe seul, sans porteur. */
  mark: string;
  size?: 'sm' | 'md' | 'lg';
  /** Affiche le nom sous le signe. */
  withName?: boolean;
  style?: CSSProperties;
};

export const Diacritic = ({ mark, size = 'md', withName, style }: Props) => {
  const info = MARKS[mark];
  const px = size === 'sm' ? '1.5rem' : size === 'lg' ? '4rem' : '2.4rem';

  const signe = (
    <span
      className="diacritic__glyph"
      style={{ fontSize: px }}
      // Le couple porteur + marque n'a pas de sens lu à voix haute.
      aria-hidden="true"
    >
      {PORTEUR}
      {mark}
    </span>
  );

  if (!withName) {
    return (
      <span className={`diacritic diacritic--${size}`} style={style} role="img" aria-label={info?.nom ?? 'signe'}>
        {signe}
      </span>
    );
  }

  return (
    <span className={`diacritic diacritic--${size} diacritic--named`} style={style}>
      {signe}
      <span className="diacritic__name">
        <strong>{info?.nom ?? '—'}</strong>
        {info && <span className="diacritic__sound">{info.son}</span>}
        {info?.faitDe && (
          /* « Deux ḍamma » que la police soude en un seul tracé : on les
             remontre séparées pour que le nom redevienne lisible. */
          <span className="diacritic__parts">
            <span aria-hidden="true">
              {PORTEUR}{info.faitDe} + {PORTEUR}{info.faitDe}
            </span>
            <em>redouble le signe simple</em>
          </span>
        )}
      </span>
    </span>
  );
};

export default Diacritic;
