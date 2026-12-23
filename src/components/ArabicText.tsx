import type { CSSProperties, ReactNode } from 'react';
import { useAppContext } from '../context/AppContext';
import { displayArabic, transliterateArabic } from '../utils/arabic';

/* Un seul endroit décide comment l'arabe s'affiche : voyelles masquées ou
   non, romanisation affichée ou non. Avant, six fichiers rejouaient chacun
   leur propre version de ces règles, avec des regex légèrement différentes. */

type ArabicTextProps = {
  children: string;
  /** Taille de la police arabe. */
  size?: string | number;
  color?: string;
  /** Afficher la romanisation même si elle est désactivée globalement. */
  forceRoman?: boolean;
  /** Ne jamais afficher la romanisation (listes où elle gênerait). */
  noRoman?: boolean;
  /** Romanisation sous le mot plutôt qu'à côté. */
  block?: boolean;
  style?: CSSProperties;
};

/**
 * Affiche un mot ou une phrase arabe.
 *
 * La romanisation est toujours calculée sur le texte **vocalisé** d'origine,
 * même quand l'affichage masque les voyelles : sinon `كتب` donnerait « ktb »
 * au lieu de « kataba ».
 */
export const ArabicText = ({
  children,
  size = '1.6rem',
  color,
  forceRoman,
  noRoman,
  block,
  style,
}: ArabicTextProps) => {
  const { showTashkeel, showRomanization } = useAppContext();
  const text = children ?? '';
  const withRoman = !noRoman && (forceRoman || showRomanization);
  const roman = withRoman ? transliterateArabic(text) : '';

  return (
    <span
      style={{
        display: 'inline-flex',
        flexDirection: block ? 'column' : 'row',
        alignItems: block ? 'center' : 'baseline',
        gap: block ? '0.15rem' : '0.45rem',
        flexWrap: 'wrap',
        verticalAlign: 'middle',
        ...style,
      }}
    >
      <span className="arabic-text" style={{ fontSize: size, color, lineHeight: 1.7 }}>
        {displayArabic(text, showTashkeel)}
      </span>
      {withRoman && roman && (
        <span className="roman-text">{roman}</span>
      )}
    </span>
  );
};

/* ─── Texte mélangé français / arabe ──────────────────────────────────── */

// `g` est volontairement absent : une regex avec ce flag conserve un
// `lastIndex` entre deux appels à `.test()`, ce qui faisait alterner
// vrai/faux de façon imprévisible dans l'ancien code des leçons.
const ARABIC_RUN = /[؀-ۿݐ-ݿ]/;
const SPLIT_RUNS = /([؀-ۿݐ-ݿ][؀-ۿݐ-ݿ\s،؛؟]*)/g;

/**
 * Découpe une chaîne mêlant français et arabe, et rend chaque passage arabe
 * avec sa romanisation. Utilisé pour les intitulés d'exercices et le corps
 * des leçons, où les deux langues se croisent dans la même phrase.
 */
export const MixedText = ({
  children,
  size = '1.25rem',
}: {
  children: ReactNode;
  size?: string;
}): ReactNode => {
  if (typeof children === 'number') return children;
  if (typeof children !== 'string') {
    if (Array.isArray(children)) {
      return children.map((child, i) => (
        <MixedText key={i} size={size}>{child as ReactNode}</MixedText>
      ));
    }
    return children;
  }

  const parts = children.split(SPLIT_RUNS).filter((p) => p !== '' && p !== undefined);
  return parts.map((part, i) =>
    ARABIC_RUN.test(part) ? (
      <ArabicText key={i} size={size}>{part.trimEnd()}</ArabicText>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
};
