import { MARKS, PORTEUR } from '../utils/diacritics';

/* ──────────────────────────────────────────────────────────────────────────
   Un signe de vocalisation, montré seul.

   Un ḥaraka n'existe pas seul : c'est une marque qui se pose sur une
   consonne. L'écrire nu donne un caractère sans support, que les polices
   placent n'importe où. La convention est le cercle pointillé U+25CC : on
   voit la marque exactement là où elle se posera.
────────────────────────────────────────────────────────────────────────── */

const SIZE = { sm: '1.4rem', md: '2.1rem', lg: '4.6rem' } as const;

type Props = {
  /** Le signe seul, sans porteur. Une shadda peut y être suivie de sa voyelle. */
  mark: string;
  size?: keyof typeof SIZE;
};

export const Diacritic = ({ mark, size = 'md' }: Props) => (
  <span
    className={`diacritic diacritic--${size}`}
    role="img"
    aria-label={[...mark].map((m) => MARKS[m]?.nom).filter(Boolean).join(' et ') || 'signe'}
  >
    <span className="diacritic__glyph" style={{ fontSize: SIZE[size] }} aria-hidden="true">{PORTEUR}{mark}</span>
  </span>
);

export default Diacritic;
