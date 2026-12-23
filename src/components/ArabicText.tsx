import type { CSSProperties, ReactNode } from 'react';
import { useAppContext } from '../context/AppContext';
import { displayArabic, transliterateArabic } from '../utils/arabic';
import { useVowels } from './vowels';
import { parseRich } from '../utils/richText';
import type { RichToken } from '../utils/richText';
import { Diacritic } from './Diacritic';

/* Un seul endroit décide comment l'arabe s'affiche : voyelles masquées ou
   non, romanisation affichée ou non. */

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
  const { showRomanization } = useAppContext();
  const vowels = useVowels();
  const text = children ?? '';
  const withRoman = !noRoman && (forceRoman || showRomanization);
  const roman = withRoman ? transliterateArabic(text) : '';

  return (
    <span className={block ? 'ar ar--block' : 'ar'} style={style}>
      <span className="arabic-text" lang="ar" style={{ fontSize: size, color }}>
        {displayArabic(text, vowels)}
      </span>
      {roman && <span className="roman-text">{roman}</span>}
    </span>
  );
};

/* ─── Texte mêlant français, arabe et mise en forme ───────────────────── */

const render = (tokens: RichToken[], size: string, markSize: 'sm' | 'md'): ReactNode =>
  tokens.map((token, i) => {
    switch (token.kind) {
      case 'arabic': return <ArabicText key={i} size={size}>{token.value}</ArabicText>;
      case 'mark': return <Diacritic key={i} mark={token.value} size={markSize} />;
      case 'strong': return <strong key={i}>{render(token.children, size, markSize)}</strong>;
      case 'em': return <em key={i}>{render(token.children, size, markSize)}</em>;
      default: return <span key={i}>{token.value}</span>;
    }
  });

/**
 * Affiche une consigne, une explication ou un fragment de leçon : l'arabe y
 * prend sa police et sa romanisation, les signes isolés leur cercle porteur,
 * `**gras**` et `*italique*` leur mise en forme.
 */
export const MixedText = ({
  children,
  size = '1.25em',
  markSize = 'sm',
}: {
  children: ReactNode;
  size?: string;
  markSize?: 'sm' | 'md';
}): ReactNode => {
  if (typeof children === 'string') return render(parseRich(children), size, markSize);
  if (Array.isArray(children)) {
    return children.map((child, i) => (
      <MixedText key={i} size={size} markSize={markSize}>{child as ReactNode}</MixedText>
    ));
  }
  return children;
};
