import type { SVGProps } from 'react';

/* ──────────────────────────────────────────────────────────────────────────
   Jeu de pictogrammes.

   Les émojis posaient trois problèmes : leur dessin change d'un système à
   l'autre (on ne maîtrise pas ce qui s'affiche), ils arrivent en couleur
   au milieu d'une interface qui n'en a qu'une, et ils ne s'alignent pas sur
   une grille — d'où ces rangées de pastilles bancales.

   Tout est tracé ici sur la même grille de 24, au même trait de 1,6, sans
   remplissage : les marques prennent la couleur du texte qui les entoure et
   restent lisibles à 16 px comme à 64.
────────────────────────────────────────────────────────────────────────── */

type Props = SVGProps<SVGSVGElement> & { size?: number };

const Svg = ({ size = 20, children, ...rest }: Props) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.6}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    {children}
  </svg>
);

/* ─── Badges : des marques géométriques, pas des trophées ─────────────── */

export const GlyphSeed = (p: Props) => (
  <Svg {...p}><path d="M12 21v-7" /><path d="M12 14c0-3.3 2.4-6 5.5-6-.2 3.4-2.5 6-5.5 6Z" /><path d="M12 16c-3 0-5.3-2.3-5.5-5.5C9.6 10.7 12 13 12 16Z" /></Svg>
);
export const GlyphPath = (p: Props) => (
  <Svg {...p}><path d="M4 20c3-1 4-4 4-8s1-7 4-7 4 3 4 7 1 7 4 8" /><circle cx="4" cy="20" r="1.4" /><circle cx="20" cy="20" r="1.4" /></Svg>
);
export const GlyphCompass = (p: Props) => (
  <Svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="m15 9-2 5-5 2 2-5 5-2Z" /></Svg>
);
export const GlyphSummit = (p: Props) => (
  <Svg {...p}><path d="m2 19 6-11 4 6 3-4 7 9H2Z" /><circle cx="18" cy="5" r="2" /></Svg>
);
export const GlyphBook = (p: Props) => (
  <Svg {...p}><path d="M12 6.5C10.5 5 8.4 4.5 4 4.5v13c4.4 0 6.5.5 8 2 1.5-1.5 3.6-2 8-2v-13c-4.4 0-6.5.5-8 2Z" /><path d="M12 6.5v13" /></Svg>
);
export const GlyphScript = (p: Props) => (
  <Svg {...p}><path d="M5 18c0-5 1.5-9 4-9s2.5 3 1 5-3 2-3 2" /><path d="M13 18c3 0 5-1.5 5-4" /><circle cx="18" cy="7" r="1.1" fill="currentColor" stroke="none" /></Svg>
);
export const GlyphFacet = (p: Props) => (
  <Svg {...p}><path d="m12 3 7 5-2.7 9H7.7L5 8l7-5Z" /><path d="m12 3-4.3 14M12 3l4.3 14M5 8h14" /></Svg>
);
export const GlyphLattice = (p: Props) => (
  <Svg {...p}><path d="m12 3 9 9-9 9-9-9 9-9Z" /><path d="m12 8 4 4-4 4-4-4 4-4Z" /></Svg>
);
export const GlyphWeave = (p: Props) => (
  <Svg {...p}><path d="M4 9h6V3" /><path d="M20 9h-6V3" /><path d="M4 15h6v6" /><path d="M20 15h-6v6" /><rect x="10" y="9" width="4" height="6" rx="1" /></Svg>
);
export const GlyphTarget = (p: Props) => (
  <Svg {...p}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /></Svg>
);
export const GlyphFlame = (p: Props) => (
  <Svg {...p}><path d="M12 21c3.3 0 6-2.5 6-5.6 0-4.2-4.5-5.6-3.6-11.4C11.3 5.4 6 8.4 6 15.4 6 18.5 8.7 21 12 21Z" /><path d="M12 21c1.4 0 2.5-1.1 2.5-2.5 0-1.9-2.5-2.6-1.6-5.2-1.8.9-3.4 2.4-3.4 5.2 0 1.4 1.1 2.5 2.5 2.5Z" /></Svg>
);
export const GlyphBolt = (p: Props) => (
  <Svg {...p}><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" /></Svg>
);
export const GlyphCrescent = (p: Props) => (
  <Svg {...p}><path d="M17 3.5A9 9 0 1 0 17 20.5 7.5 7.5 0 0 1 17 3.5Z" /></Svg>
);

/* ─── Catégories de vocabulaire ───────────────────────────────────────── */

export const GlyphSpark = (p: Props) => (
  <Svg {...p}><path d="M12 3v5M12 16v5M3 12h5M16 12h5" /><path d="m7 7 2.5 2.5M14.5 14.5 17 17M17 7l-2.5 2.5M9.5 14.5 7 17" /></Svg>
);
export const GlyphBrick = (p: Props) => (
  <Svg {...p}><rect x="3" y="5" width="18" height="5" rx="1" /><rect x="3" y="14" width="18" height="5" rx="1" /><path d="M9 5v5M15 14v5" /></Svg>
);
export const GlyphPalette = (p: Props) => (
  <Svg {...p}><path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-1.5-1-1.8-1-2.8 0-.8.7-1.5 1.6-1.5H16a5 5 0 0 0 5-5c0-3.9-4-7-9-7Z" /><circle cx="7.5" cy="11" r="1" fill="currentColor" stroke="none" /><circle cx="11" cy="7.5" r="1" fill="currentColor" stroke="none" /><circle cx="15.5" cy="9" r="1" fill="currentColor" stroke="none" /></Svg>
);
export const GlyphFamily = (p: Props) => (
  <Svg {...p}><circle cx="8" cy="7" r="2.6" /><circle cx="16.5" cy="8" r="2.1" /><path d="M3 19c0-3 2.2-5 5-5s5 2 5 5" /><path d="M14 19c0-2.4 1.3-4 3-4s3 1.6 3 4" /></Svg>
);
export const GlyphArch = (p: Props) => (
  <Svg {...p}><path d="M4 20V11a8 8 0 0 1 16 0v9" /><path d="M9 20v-7a3 3 0 0 1 6 0v7" /><path d="M2 20h20" /></Svg>
);
export const GlyphLeaf = (p: Props) => (
  <Svg {...p}><path d="M5 19C4 11 9 4 20 4c0 11-7 15-13 14Z" /><path d="M12 12c-2.6 1.8-4.3 4.2-5 7" /></Svg>
);
export const GlyphNumbers = (p: Props) => (
  <Svg {...p}><path d="M9 4 7 20M17 4l-2 16" /><path d="M4 9h16M3 15h16" /></Svg>
);
export const GlyphBowl = (p: Props) => (
  <Svg {...p}><path d="M3 11h18a9 9 0 0 1-9 8 9 9 0 0 1-9-8Z" /><path d="M9 7.5c0-1 1-1.5 1-2.5M13 7c0-1.2 1-1.8 1-3" /></Svg>
);
export const GlyphBox = (p: Props) => (
  <Svg {...p}><path d="M3 8 12 4l9 4v8l-9 4-9-4V8Z" /><path d="m3 8 9 4 9-4M12 12v8" /></Svg>
);
export const GlyphGreet = (p: Props) => (
  <Svg {...p}><path d="M3 13.5 7 9l4.5 3.2L16 8l5 4.5" /><path d="M3 13.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5.5" /><path d="M7 9V5" /></Svg>
);
export const GlyphHourglass = (p: Props) => (
  <Svg {...p}><path d="M6 3h12M6 21h12" /><path d="M7 3v3.5c0 2 5 3.7 5 5.5s-5 3.5-5 5.5V21" /><path d="M17 3v3.5c0 2-5 3.7-5 5.5s5 3.5 5 5.5V21" /></Svg>
);
export const GlyphCar = (p: Props) => (
  <Svg {...p}><path d="M4 16v-3l2-5h12l2 5v3" /><path d="M3 16h18v3h-3v-3M6 19v-3H3" /><circle cx="7.5" cy="16" r="1.6" /><circle cx="16.5" cy="16" r="1.6" /></Svg>
);
export const GlyphVerb = (p: Props) => (
  <Svg {...p}><path d="M4 12h7" /><path d="m13 7 5 5-5 5" /><path d="M20 5v14" /></Svg>
);
export const GlyphShirt = (p: Props) => (
  <Svg {...p}><path d="M9 3 4 6l2 4 2-1v12h8V9l2 1 2-4-5-3-3 2-3-2Z" /></Svg>
);

export const GlyphGlobe = (p: Props) => (
  <Svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5s1.2-6.2 3.6-8.5Z" /></Svg>
);
export const GlyphBody = (p: Props) => (
  <Svg {...p}><circle cx="12" cy="5.2" r="2.2" /><path d="M6 10.2c2 .7 4 1 6 1s4-.3 6-1M12 11.2v4.3M12 15.5 9 21M12 15.5l3 5.5" /></Svg>
);
export const GlyphFace = (p: Props) => (
  <Svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M8.5 14.2c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8" /><path d="M9 9.6v.8M15 9.6v.8" /></Svg>
);
export const GlyphHouse = (p: Props) => (
  <Svg {...p}><path d="m3.5 11 8.5-7 8.5 7" /><path d="M6 9.5V20h12V9.5" /><path d="M10 20v-5.5h4V20" /></Svg>
);
export const GlyphBird = (p: Props) => (
  <Svg {...p}><path d="M3.5 17.5c5.5 1.5 11-.5 12-6.5.2-1.500 1.200-2.500 2.500-2.500.9 0 1.600.4 2 1l1.500.7-1.700.9c-.3 5-3.800 8.400-8.800 8.400-3 0-5.500-.6-7.500-2Z" /><path d="M8 16c1.200-3.600 1.200-7-.5-10.500 3.200 1 5.500 3.200 6.500 6" /></Svg>
);
export const GlyphCase = (p: Props) => (
  <Svg {...p}><rect x="3" y="8" width="18" height="11.5" rx="1.5" /><path d="M9 8V6a1.500 1.500 0 0 1 1.500-1.500h3A1.500 1.500 0 0 1 15 6v2M3 13h18" /></Svg>
);
export const GlyphScreen = (p: Props) => (
  <Svg {...p}><rect x="3" y="4.500" width="18" height="12" rx="1.500" /><path d="M9 20h6M12 16.500V20" /><path d="m10.500 8 3.500 2.500-3.500 2.500V8Z" /></Svg>
);
export const GlyphSpeech = (p: Props) => (
  <Svg {...p}><path d="M4 5h16v11h-8.500L7 20v-4H4V5Z" /><path d="M8 9h8M8 12h5" /></Svg>
);
export const GlyphBall = (p: Props) => (
  <Svg {...p}><circle cx="12" cy="12" r="8.500" /><path d="m12 8.300 3.500 2.500-1.300 4.100H9.800l-1.300-4.100L12 8.300Z" /><path d="M12 8.300V3.500M15.500 10.800l4.600-1.500M14.200 14.900l2.900 4M9.800 14.900l-2.900 4M8.500 10.800 3.900 9.300" /></Svg>
);
export const GlyphTool = (p: Props) => (
  <Svg {...p}><path d="M14.500 5.500a4 4 0 0 0-5 5L4 16a2.100 2.100 0 0 0 3 3l5.500-5.500a4 4 0 0 0 5-5L15 11l-2-2 2.500-2.500Z" /></Svg>
);
export const GlyphColumns = (p: Props) => (
  <Svg {...p}><path d="M3.500 9 12 4l8.500 5M5 9h14M6.500 12v5M10.200 12v5M13.800 12v5M17.500 12v5M4 20h16" /></Svg>
);
export const GlyphSun = (p: Props) => (
  <Svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600 18 18M18 6l-1.400 1.400M7.400 16.600 6 18" /></Svg>
);
