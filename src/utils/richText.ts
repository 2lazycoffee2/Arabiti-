/* ──────────────────────────────────────────────────────────────────────────
   Découpage d'un texte mêlant français, arabe et mise en forme légère.

   Trois choses se croisent dans une consigne ou une explication : du gras et
   de l'italique (`**`, `*`), des passages arabes, et des signes de
   vocalisation cités seuls (« la ḍamma ـُ »). Chacune a son rendu.

   Un signe n'est « isolé » que s'il ne touche aucune lettre. L'ancienne
   version ne regardait que le caractère précédent : dans مُدَرِّس, la shadda
   suit une voyelle et non une lettre, et le mot était coupé en deux.
────────────────────────────────────────────────────────────────────────── */

export type RichToken =
  | { kind: 'text'; value: string }
  | { kind: 'arabic'; value: string }
  | { kind: 'mark'; value: string }
  | { kind: 'strong' | 'em'; children: RichToken[] };

const LETTER = '\\u0621-\\u064A\\u0671';

// Le premier groupe tient lieu de « non précédé de » : l'assertion arrière
// (`(?<!…)`) fait échouer toute la page sur les iPhone d'avant iOS 16.4.
const ISOLATED = new RegExp(
  `(^|[^${LETTER}\\p{M}\\u0640])[\\u0640\\u25CC]?(\\p{M}+)\\u0640?(?![${LETTER}\\p{M}])`,
  'u',
);

/** Un signe de vocalisation cité seul, avec ou sans support : ـَ */
export const isMarkOnly = (text: string): boolean => /^(?:\u0640|\u25CC)?\p{M}+$/u.test(text);

/**
 * Un passage arabe : des mots et la ponctuation qui les sépare. Un deux-points
 * n'en fait partie que collé au mot, à l'arabe ; précédé d'une espace, c'est
 * celui de la phrase française. Le trait d'union sert aux racines (ك-ت-ب).
 */
const ARABIC_CHAR = '[\\u0600-\\u06FF\\u0750-\\u077F]';
const ARABIC_RUN = new RegExp(
  `[«(]?${ARABIC_CHAR}+(?:[»)]?[:.!…-]*[ \\u00A0]*[«(]?${ARABIC_CHAR}+)*[»)]?[!.…]*`,
  'u',
);

/** Retire un signe ouvrant ou fermant qui n'a pas son pendant dans le passage. */
function unpaired(value: string, open: string, close: string): [number, number] {
  return [
    value.startsWith(open) && !value.includes(close) ? 1 : 0,
    new RegExp(`\\${close}[!.…]*$`).test(value) && !value.includes(open)
      ? value.length - value.lastIndexOf(close)
      : 0,
  ];
}

function splitArabic(text: string): RichToken[] {
  const out: RichToken[] = [];
  let rest = text;
  while (rest) {
    const m = ARABIC_RUN.exec(rest);
    if (!m) break;
    let value = m[0];
    let start = m.index;
    for (const [open, close] of [['«', '»'], ['(', ')']]) {
      const [head, tail] = unpaired(value, open, close);
      value = value.slice(head, value.length - tail);
      start += head;
    }
    // Un point final est celui de la phrase française, sauf si tout est en arabe.
    const alone = out.length === 0 && start === 0;
    if (/[.!]$/.test(value) && !(alone && /\s/.test(value))) value = value.slice(0, -1);
    if (start > 0) out.push({ kind: 'text', value: rest.slice(0, start) });
    out.push({ kind: 'arabic', value });
    rest = rest.slice(start + value.length);
  }
  if (rest) out.push({ kind: 'text', value: rest });
  return out;
}

function splitMarks(text: string): RichToken[] {
  const out: RichToken[] = [];
  let rest = text;
  while (rest) {
    const m = ISOLATED.exec(rest);
    if (!m) break;
    const start = m.index + m[1].length;
    if (start > 0) out.push(...splitArabic(rest.slice(0, start)));
    out.push({ kind: 'mark', value: m[2] });
    rest = rest.slice(m.index + m[0].length);
  }
  if (rest) out.push(...splitArabic(rest));
  return out;
}

const INLINE = /\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*/;

/** Découpe une chaîne en morceaux prêts à afficher. */
export function parseRich(text: string): RichToken[] {
  const out: RichToken[] = [];
  let rest = text;
  while (rest) {
    const m = INLINE.exec(rest);
    if (!m) break;
    if (m.index > 0) out.push(...splitMarks(rest.slice(0, m.index)));
    out.push({ kind: m[1] ? 'strong' : 'em', children: splitMarks(m[1] ?? m[2]) });
    rest = rest.slice(m.index + m[0].length);
  }
  if (rest) out.push(...splitMarks(rest));
  return out;
}

/** Une chaîne qui n'est faite que d'arabe (et de ponctuation). */
export const isArabicOnly = (text: string): boolean =>
  /[\u0621-\u064A]/.test(text) && !/\p{Script=Latin}/u.test(text);
