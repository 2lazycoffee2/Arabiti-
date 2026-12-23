/* ──────────────────────────────────────────────────────────────────────────
   Correction d'une lettre tracée au doigt.

   Le modèle est une ligne médiane, dans un carré de 100 : ce que suivrait la
   pointe d'un stylo. On vérifie quatre choses, dans l'ordre où elles se
   voient : le nombre de points, puis que toute la lettre est là, que rien ne
   dépasse, et que le geste part du bon côté.

   La tolérance est large : on corrige une lettre, pas une calligraphie.
────────────────────────────────────────────────────────────────────────── */

export type Point = [number, number];
export type LetterModel = {
  /** Contour de la lettre, pour l'afficher sans dépendre d'une police. */
  d: string;
  strokes: Point[][];
  dots: Point[];
};

export type TraceVerdict = {
  ok: boolean;
  message: string;
  /** La lettre que l'on croirait lire, si ce n'est pas la bonne. */
  lookalike?: string;
  /** Le tracé, ramené à l'échelle du modèle : c'est lui qu'on superpose. */
  ink: Point[][];
};

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (s: Point[]) => s.reduce((sum, p, i) => (i ? sum + dist(s[i - 1], p) : 0), 0);
const nearest = (p: Point, list: Point[]) => list.reduce((min, q) => Math.min(min, dist(p, q)), Infinity);

/** Un point tous les `step`, pour qu'un geste lent ne pèse pas plus qu'un rapide. */
function resample(stroke: Point[], step = 1.5): Point[] {
  if (stroke.length < 2) return stroke;
  const out: Point[] = [stroke[0]];
  let left = step;
  for (let i = 1; i < stroke.length; i++) {
    let from = stroke[i - 1];
    let gap = dist(from, stroke[i]);
    while (gap >= left) {
      const t = left / gap;
      from = [from[0] + (stroke[i][0] - from[0]) * t, from[1] + (stroke[i][1] - from[1]) * t];
      out.push(from);
      gap = dist(from, stroke[i]);
      left = step;
    }
    left -= gap;
  }
  return out;
}

const boundsOf = (points: Point[]) => {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, size: Math.max(x1 - x0, y1 - y0, 1) };
};

/** Au-dessous de cette longueur, un trait est un point. */
const DOT_LENGTH = 9;

/** Écart moyen entre deux formes, dans les deux sens. */
function gap(a: Point[], b: Point[]): number {
  const mean = (from: Point[], to: Point[]) => from.reduce((sum, p) => sum + nearest(p, to), 0) / from.length;
  return (mean(a, b) + mean(b, a)) / 2;
}

/** Ramène un corps de lettre au même centre et à la même taille. */
function centred(points: Point[]): Point[] {
  const { cx, cy, size } = boundsOf(points);
  return points.map(([x, y]) => [((x - cx) / size) * 78, ((y - cy) / size) * 78]);
}

/** La lettre dont le corps ressemble le plus au tracé, et de combien elle
 *  devance celle qu'on attendait (1 : à égalité). */
function closest(body: Point[], model: LetterModel, all: Record<string, LetterModel>) {
  const ink = centred(body);
  const expected = gap(ink, centred(model.strokes.flat()));
  let id = '';
  let best = expected;
  for (const [key, other] of Object.entries(all)) {
    const d = gap(ink, centred(other.strokes.flat()));
    if (d < best) { best = d; id = key; }
  }
  return { id, lead: expected / Math.max(best, 0.1), expected };
}

/**
 * `free` : tracé de mémoire, sans modèle dessous. La taille et la place sur la
 * feuille ne comptent alors pas, seule la forme est jugée.
 */
export function gradeTrace(
  model: LetterModel,
  drawn: Point[][],
  free: boolean,
  /** Toutes les lettres, pour dire à laquelle un tracé libre ressemble. */
  all: Record<string, LetterModel> = {},
): TraceVerdict {
  let ink = drawn.filter((s) => s.length);
  const no = (message: string): TraceVerdict => ({ ok: false, message, ink });
  if (!ink.length) return no('Tracez la lettre avant de vérifier.');

  const { cx, cy, size } = boundsOf(ink.flat());
  if (free) {
    const target = boundsOf([...model.strokes.flat(), ...model.dots]);
    const k = target.size / size;
    ink = ink.map((s) => s.map(([x, y]): Point => [target.cx + (x - cx) * k, target.cy + (y - cy) * k]));
  }

  const isDot = (s: Point[]) => lengthOf(s) < DOT_LENGTH;
  const lines = ink.filter((s) => !isDot(s)).map((s) => resample(s));
  const marks = ink.filter(isDot);
  const wanted = model.dots.length;
  // Deux points s'écrivent souvent d'un petit trait : il compte pour les deux.
  const dashes = wanted > 1
    ? lines.filter((s) => lengthOf(s) < 32 && model.dots.filter((d) => nearest(d, s) < 12).length > 1)
    : [];
  const body = lines.filter((s) => !dashes.includes(s));

  if (!body.length) return no('Commencez par le corps de la lettre, puis posez les points.');
  if (!dashes.length) {
    if (marks.length < wanted) {
      const missing = wanted - marks.length;
      return no(missing > 1 ? `Il manque ${missing} points.` : 'Il manque un point.');
    }
    if (marks.length > wanted) return no(wanted ? 'Il y a un point de trop.' : 'Cette lettre n’a pas de point.');
  }

  const near = free ? 13 : 9;
  const dotsPlaced = [...marks, ...dashes].flat();
  if (model.dots.some((d) => nearest(d, dotsPlaced) > near + 5)) {
    const above = model.dots[0][1] < boundsOf(model.strokes.flat()).cy;
    return no(`Les points ne sont pas à leur place\u00A0: ils vont ${above ? 'au-dessus' : 'au-dessous'}.`);
  }

  const inkPoints = body.flat();
  if (free) {
    const { id, lead, expected } = closest(inkPoints, model, all);
    if (id && lead > 1.2) return { ...no('On y lirait plutôt une autre lettre.'), lookalike: id };
    if (expected > 7.5) return no('La forme s’éloigne trop de la lettre. Reprenez-la avec le modèle.');
  }
  for (const [i, stroke] of model.strokes.entries()) {
    const covered = stroke.filter((p) => nearest(p, inkPoints) <= near).length / stroke.length;
    // Le début et la fin comptent : c'est là qu'une lettre s'arrête trop tôt.
    const ends = Math.max(nearest(stroke[0], inkPoints), nearest(stroke[stroke.length - 1], inkPoints));
    if (covered < (free ? 0.8 : 0.85) || ends > near + 4) {
      return no(i > 0 ? 'Il manque le second trait de la lettre.' : 'Il manque une partie de la lettre. Suivez-la jusqu’au bout.');
    }
  }
  const line = model.strokes.flat();
  const astray = inkPoints.filter((p) => nearest(p, line) > near + 2).length / inkPoints.length;
  if (astray > 0.15) return no('Le trait s’écarte trop de la lettre.');

  const main = model.strokes[0];
  const [start, end] = [main[0], main[main.length - 1]];
  const first = body[0][0];
  const reversed = dist(start, end) > 20 && dist(first, end) + 10 < dist(first, start);
  return {
    ok: true,
    ink,
    message: reversed
      ? 'La forme est bonne, mais le geste part de l’autre bout, là où est le repère vert.'
      : 'Bien tracé.',
  };
}
