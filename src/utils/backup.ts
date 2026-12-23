/* ──────────────────────────────────────────────────────────────────────────
   Sauvegarde de la progression dans un fichier.

   Tout vit dans le navigateur : changer de téléphone ou vider ses données
   effaçait des mois de travail. Le fichier contient la progression et le
   prénom, rien d'autre.

   Reprendre une sauvegarde n'écrase pas : elle se fond dans la progression
   présente, en gardant partout le meilleur des deux. On peut donc aussi s'en
   servir pour réunir un ordinateur et un téléphone.
────────────────────────────────────────────────────────────────────────── */

import { dayKey, normalize, passedLessonIds } from './progress.ts';
import type { ExamRecord, LessonResult, ProgressState, SrsItem } from './progress.ts';

const APP = 'arabiti';

export type Backup = {
  app: typeof APP;
  /** Jour de la sauvegarde. */
  at: string;
  name: string;
  progress: ProgressState;
};

export const makeBackup = (progress: ProgressState, name: string): Backup => ({
  app: APP, at: dayKey(), name, progress,
});

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

const keep = <T>(value: unknown, valid: (v: Record<string, unknown>) => boolean): Record<string, T> =>
  Object.fromEntries(
    Object.entries(isRecord(value) ? value : {}).filter(([, v]) => isRecord(v) && valid(v)),
  ) as Record<string, T>;

/**
 * Lit un fichier de sauvegarde. Renvoie `null` si ce n'en est pas un. Ce qui
 * est abîmé à l'intérieur est laissé de côté : une ligne illisible ne doit pas
 * faire planter le profil ensuite.
 */
export function readBackup(text: string): Backup | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!isRecord(raw) || raw.app !== APP || !isRecord(raw.progress)) return null;
  const p = raw.progress;

  const progress = normalize({
    version: isCount(p.version) ? p.version : 0,
    startDate: isDay(p.startDate) ? p.startDate : undefined,
    days: Object.fromEntries(Object.entries(isRecord(p.days) ? p.days : {}).filter(([d, n]) => isDay(d) && isCount(n))) as Record<string, number>,
    xp: isCount(p.xp) ? p.xp : 0,
    studySeconds: isCount(p.studySeconds) ? p.studySeconds : 0,
    srs: keep<SrsItem>(p.srs, (v) => isCount(v.box) && v.box <= 4 && isDay(v.due) && isCount(v.seen) && isCount(v.correct) && isCount(v.lapses) && isDay(v.lastAt)),
    lessons: keep<LessonResult>(p.lessons, (v) => isCount(v.bestScore) && isCount(v.total) && isCount(v.attempts) && isDay(v.lastAt)),
    stories: Array.isArray(p.stories) ? p.stories.filter((s) => typeof s === 'string') : [],
    traced: Array.isArray(p.traced) ? p.traced.filter((s) => typeof s === 'string') : [],
    quizzes: Array.isArray(p.quizzes) ? p.quizzes.filter((q) => isRecord(q) && isCount(q.score) && isCount(q.total) && isDay(q.at)) : [],
    exams: Object.fromEntries(
      Object.entries(keep<ExamRecord>(p.exams, (v) => isCount(v.best) && Array.isArray(v.attempts)))
        .filter(([level]) => ['A1', 'A2', 'B1'].includes(level))
        .map(([level, exam]) => [level, {
          ...exam,
          attempts: exam.attempts.filter((a) => isRecord(a) && isDay(a.at) && isCount(a.score) && isRecord(a.sections) && isCount(a.seed)),
        }]),
    ),
  });
  return {
    app: APP,
    at: isDay(raw.at) ? raw.at : dayKey(),
    name: typeof raw.name === 'string' ? raw.name.slice(0, 30) : '',
    progress,
  };
}

/* ─── Fusion ───────────────────────────────────────────────────────────── */

const mergeMaps = <T>(a: Record<string, T>, b: Record<string, T>, pick: (x: T, y: T) => T): Record<string, T> => {
  const out = { ...a };
  for (const [key, value] of Object.entries(b)) out[key] = key in out ? pick(out[key], value) : value;
  return out;
};

const union = <T>(a: T[], b: T[], key: (item: T) => string): T[] =>
  [...new Map([...a, ...b].map((item) => [key(item), item])).values()];

const ratio = (r: LessonResult) => (r.total ? r.bestScore / r.total : 0);
const byDate = (a: { at: string }, b: { at: string }) => a.at.localeCompare(b.at);

const mergeExam = (a: ExamRecord, b: ExamRecord): ExamRecord => {
  const passed = [a.passedAt, b.passedAt].filter((d) => d !== undefined).sort()[0];
  return {
    best: Math.max(a.best, b.best),
    ...(passed ? { passedAt: passed } : {}),
    attempts: union(a.attempts, b.attempts, (t) => `${t.at}-${t.seed}-${t.score}`).sort(byDate).slice(-10),
  };
};

/** Réunit deux progressions. Reprendre deux fois le même fichier ne change rien. */
export function mergeProgress(a: ProgressState, b: ProgressState): ProgressState {
  const days = mergeMaps(a.days, b.days, Math.max);
  const earned = Object.values(days).reduce((sum, n) => sum + n, 0);
  return {
    version: a.version,
    startDate: a.startDate < b.startDate ? a.startDate : b.startDate,
    days,
    xp: Math.max(a.xp, b.xp, earned),
    studySeconds: Math.max(a.studySeconds, b.studySeconds),
    // La révision la plus récente dit où en est vraiment la mémoire.
    srs: mergeMaps(a.srs, b.srs, (x, y) =>
      y.lastAt > x.lastAt || (y.lastAt === x.lastAt && y.seen > x.seen) ? y : x),
    lessons: mergeMaps(a.lessons, b.lessons, (x, y) => ({
      ...(ratio(y) > ratio(x) ? y : x),
      attempts: Math.max(x.attempts, y.attempts),
      lastAt: x.lastAt > y.lastAt ? x.lastAt : y.lastAt,
    })),
    stories: [...new Set([...a.stories, ...b.stories])],
    traced: [...new Set([...a.traced, ...b.traced])],
    quizzes: union(a.quizzes, b.quizzes, (q) => JSON.stringify(q)).sort(byDate).slice(-50),
    exams: mergeMaps(a.exams as Record<string, ExamRecord>, b.exams as Record<string, ExamRecord>, mergeExam),
  };
}

/** Ce que contient une sauvegarde, pour savoir si c'est la bonne. */
export const describeBackup = ({ progress }: Backup) => ({
  lessons: passedLessonIds(progress).length,
  words: Object.keys(progress.srs).filter((k) => k.startsWith('vocab:')).length,
  days: Object.keys(progress.days).length,
});
