/* ──────────────────────────────────────────────────────────────────────────
   Suivi de l'étudiant.

   Un seul objet dans localStorage (`arabiti-progress`) regroupe tout :
   historique d'activité, XP, révisions espacées, résultats de quiz. Avant,
   le profil lisait des clés (`pa-streak`, `pa-study-time`…) que rien
   n'écrivait jamais : les statistiques affichées étaient donc fictives.
────────────────────────────────────────────────────────────────────────── */

import { safeGetJSON, safeSetJSON, safeGetItem, safeRemoveItem } from './storage';

export const PROGRESS_KEY = 'arabiti-progress';
const PROGRESS_VERSION = 2;

/* ─── Répétition espacée (système de Leitner) ──────────────────────────── */

/** Intervalle de révision, en jours, pour chaque boîte. */
export const BOX_INTERVALS = [0, 1, 3, 7, 21] as const;
export const MAX_BOX = BOX_INTERVALS.length - 1;

export type SrsItem = {
  /** Boîte de Leitner : 0 = à découvrir, 4 = mémorisé durablement. */
  box: number;
  /** Date (YYYY-MM-DD) à partir de laquelle l'item doit être revu. */
  due: string;
  seen: number;
  correct: number;
  /** Nombre de fois où un item déjà acquis a été oublié. */
  lapses: number;
  lastAt: string;
};

export type LessonResult = {
  bestScore: number;
  total: number;
  attempts: number;
  lastAt: string;
};

export type QuizRun = {
  kind: 'conjugaison' | 'alphabet';
  level: string;
  score: number;
  total: number;
  at: string;
};

export type ProgressState = {
  version: number;
  /** Premier jour d'utilisation (ISO court). */
  startDate: string;
  /** XP gagnés par jour : sert à la série et au calendrier d'activité. */
  days: Record<string, number>;
  xp: number;
  studySeconds: number;
  /** Clés de la forme `vocab:v12`, `verb:verb1`, `letter:baa`. */
  srs: Record<string, SrsItem>;
  lessons: Record<string, LessonResult>;
  stories: string[];
  /** Les 50 dernières sessions de quiz. */
  quizzes: QuizRun[];
};

export type SrsDomain = 'vocab' | 'verb' | 'letter';

export const srsKey = (domain: SrsDomain, id: string) => `${domain}:${id}`;

/* ─── Dates ────────────────────────────────────────────────────────────── */

/** Jour local au format YYYY-MM-DD (pas d'UTC : la série suit le fuseau). */
export const dayKey = (d: Date = new Date()): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const addDays = (key: string, days: number): string => {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + days));
};

const daysBetween = (from: string, to: string): number => {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / 86_400_000);
};

/* ─── État ─────────────────────────────────────────────────────────────── */

export const emptyProgress = (): ProgressState => ({
  version: PROGRESS_VERSION,
  startDate: dayKey(),
  days: {},
  xp: 0,
  studySeconds: 0,
  srs: {},
  lessons: {},
  stories: [],
  quizzes: [],
});

/** Complète un état partiel ou issu d'une version antérieure. */
const normalize = (raw: Partial<ProgressState> | null): ProgressState => {
  const base = emptyProgress();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    version: PROGRESS_VERSION,
    startDate: raw.startDate || base.startDate,
    days: raw.days ?? {},
    srs: raw.srs ?? {},
    lessons: raw.lessons ?? {},
    stories: Array.isArray(raw.stories) ? raw.stories : [],
    quizzes: Array.isArray(raw.quizzes) ? raw.quizzes.slice(-50) : [],
  };
};

/**
 * Reprend les anciennes clés (`parallel-arabic-acquired`, `masteredLetters`…)
 * pour qu'un utilisateur déjà en cours ne reparte pas de zéro. Les items
 * récupérés entrent en boîte 3 : connus, mais à reconfirmer une fois.
 */
const migrateLegacy = (state: ProgressState): ProgressState => {
  const today = dayKey();
  const adopt = (domain: SrsDomain, ids: unknown) => {
    if (!Array.isArray(ids)) return;
    for (const id of ids) {
      if (typeof id !== 'string') continue;
      const key = srsKey(domain, id);
      if (state.srs[key]) continue;
      state.srs[key] = {
        box: 3,
        due: today,
        seen: 1,
        correct: 1,
        lapses: 0,
        lastAt: today,
      };
    }
  };

  adopt('vocab', safeGetJSON<unknown>('parallel-arabic-acquired', null));
  adopt('verb', safeGetJSON<unknown>('parallel-arabic-verbs', null));
  adopt('letter', safeGetJSON<unknown>('masteredLetters', null));

  const legacyStories = safeGetJSON<unknown>('pa-progress-stories', null);
  if (Array.isArray(legacyStories)) {
    state.stories = Array.from(
      new Set([...state.stories, ...legacyStories.filter((s): s is string => typeof s === 'string')]),
    );
  }

  const legacyStart = safeGetItem('pa-start-date');
  if (legacyStart) {
    const parsed = new Date(legacyStart);
    if (!Number.isNaN(parsed.getTime())) state.startDate = dayKey(parsed);
  }

  return state;
};

export const loadProgress = (): ProgressState => {
  const stored = safeGetJSON<Partial<ProgressState> | null>(PROGRESS_KEY, null);
  const state = normalize(stored);
  return stored ? state : migrateLegacy(state);
};

export const saveProgress = (state: ProgressState) => safeSetJSON(PROGRESS_KEY, state);

export const clearProgress = () => {
  safeRemoveItem(PROGRESS_KEY);
  // Nettoie aussi les clés de l'ancienne version, sinon la migration
  // les réimporterait au prochain chargement.
  for (const key of [
    'parallel-arabic-acquired',
    'parallel-arabic-verbs',
    'masteredLetters',
    'pa-progress-lessons',
    'pa-progress-stories',
    'pa-start-date',
    'pa-last-activity',
    'pa-streak',
    'pa-study-time',
  ]) {
    safeRemoveItem(key);
  }
};

/* ─── Mutations (toutes pures : elles renvoient un nouvel état) ─────────── */

const withActivity = (state: ProgressState, xp: number): ProgressState => {
  const today = dayKey();
  return {
    ...state,
    xp: state.xp + xp,
    days: { ...state.days, [today]: (state.days[today] ?? 0) + xp },
  };
};

/** Enregistre une activité sans objet révisé (lecture, exploration). */
export const addXp = (state: ProgressState, xp: number): ProgressState =>
  withActivity(state, xp);

export const addStudyTime = (state: ProgressState, seconds: number): ProgressState => {
  if (seconds <= 0) return state;
  const today = dayKey();
  return {
    ...state,
    studySeconds: state.studySeconds + seconds,
    // Du temps passé compte comme activité du jour, même sans bonne réponse.
    days: { ...state.days, [today]: state.days[today] ?? 0 },
  };
};

export const XP = {
  exercise: 2,
  lessonPassed: 20,
  reviewCorrect: 3,
  reviewWrong: 1,
  quizCorrect: 3,
  story: 15,
} as const;

/**
 * Enregistre une révision. En cas de réussite l'item monte d'une boîte, en
 * cas d'échec il retombe en boîte 1 (et non 0 : il a déjà été rencontré).
 */
export const reviewItem = (
  state: ProgressState,
  domain: SrsDomain,
  id: string,
  correct: boolean,
): ProgressState => {
  const key = srsKey(domain, id);
  const today = dayKey();
  const prev: SrsItem = state.srs[key] ?? {
    box: 0, due: today, seen: 0, correct: 0, lapses: 0, lastAt: today,
  };

  const box = correct ? Math.min(prev.box + 1, MAX_BOX) : Math.max(1, prev.box - 1);
  const next: SrsItem = {
    box,
    due: addDays(today, BOX_INTERVALS[box]),
    seen: prev.seen + 1,
    correct: prev.correct + (correct ? 1 : 0),
    lapses: prev.lapses + (!correct && prev.box >= 3 ? 1 : 0),
    lastAt: today,
  };

  return withActivity(
    { ...state, srs: { ...state.srs, [key]: next } },
    correct ? XP.reviewCorrect : XP.reviewWrong,
  );
};

/** Marque un item comme acquis d'un coup (bouton « je connais déjà »). */
export const markKnown = (
  state: ProgressState,
  domain: SrsDomain,
  id: string,
  known: boolean,
): ProgressState => {
  const key = srsKey(domain, id);
  const today = dayKey();
  const srs = { ...state.srs };
  if (!known) {
    delete srs[key];
    return { ...state, srs };
  }
  const prev = srs[key];
  srs[key] = {
    box: MAX_BOX,
    due: addDays(today, BOX_INTERVALS[MAX_BOX]),
    seen: (prev?.seen ?? 0) + 1,
    correct: (prev?.correct ?? 0) + 1,
    lapses: prev?.lapses ?? 0,
    lastAt: today,
  };
  return withActivity({ ...state, srs }, XP.reviewCorrect);
};

export const recordLessonAttempt = (
  state: ProgressState,
  lessonId: string,
  score: number,
  total: number,
): ProgressState => {
  const prev = state.lessons[lessonId];
  const result: LessonResult = {
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    total,
    attempts: (prev?.attempts ?? 0) + 1,
    lastAt: dayKey(),
  };
  const firstPass = !isLessonPassed(prev, total) && isLessonPassed(result, total);
  return withActivity(
    { ...state, lessons: { ...state.lessons, [lessonId]: result } },
    score * XP.exercise + (firstPass ? XP.lessonPassed : 0),
  );
};

export const recordQuizRun = (state: ProgressState, run: Omit<QuizRun, 'at'>): ProgressState =>
  withActivity(
    { ...state, quizzes: [...state.quizzes, { ...run, at: dayKey() }].slice(-50) },
    run.score * XP.quizCorrect,
  );

/**
 * Marque une histoire comme lue, et fait entrer son vocabulaire dans la
 * file de révision.
 *
 * Lire un mot en contexte est le moment où il s'ancre : c'est le seul
 * endroit de l'app où il a un sens plutôt qu'une traduction. Sans ce
 * rattachement, on pouvait lire les vingt-et-une histoires sans qu'un
 * seul mot soit programmé pour revenir.
 *
 * Les mots entrent en boîte 1, pas 0 : ils ont été rencontrés, pas appris.
 * Un mot déjà suivi n'est pas touché — une lecture ne doit pas effacer un
 * historique de révision plus avancé.
 */
export const toggleStory = (
  state: ProgressState,
  storyId: string,
  vocabIds: string[] = [],
): ProgressState => {
  const done = state.stories.includes(storyId);
  const stories = done
    ? state.stories.filter((s) => s !== storyId)
    : [...state.stories, storyId];

  const srs = { ...state.srs };
  if (!done) {
    const today = dayKey();
    for (const id of vocabIds) {
      const key = srsKey('vocab', id);
      if (srs[key]) continue;
      srs[key] = {
        box: 1,
        due: addDays(today, BOX_INTERVALS[1]),
        seen: 1,
        correct: 0,
        lapses: 0,
        lastAt: today,
      };
    }
  }

  return withActivity({ ...state, stories, srs }, done ? 0 : XP.story);
};

/* ─── Lectures dérivées ────────────────────────────────────────────────── */

/** Seuil de validation d'une leçon : 80 % de bonnes réponses. */
export const LESSON_PASS_RATIO = 0.8;

export const isLessonPassed = (result: LessonResult | undefined, total?: number): boolean => {
  if (!result) return false;
  const max = total ?? result.total;
  if (!max) return false;
  return result.bestScore / max >= LESSON_PASS_RATIO;
};

export const passedLessonIds = (state: ProgressState): string[] =>
  Object.entries(state.lessons)
    .filter(([, r]) => isLessonPassed(r))
    .map(([id]) => id);

/**
 * Série de jours consécutifs avec activité. Elle reste valide si
 * l'utilisateur n'a encore rien fait aujourd'hui mais était actif hier.
 */
export const currentStreak = (state: ProgressState): number => {
  const today = dayKey();
  let cursor = state.days[today] !== undefined ? today : addDays(today, -1);
  if (state.days[cursor] === undefined) return 0;
  let streak = 0;
  while (state.days[cursor] !== undefined) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
};

export const longestStreak = (state: ProgressState): number => {
  const days = Object.keys(state.days).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of days) {
    run = prev && daysBetween(prev, day) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
};

export const activeDays = (state: ProgressState): number => Object.keys(state.days).length;

export const daysSinceStart = (state: ProgressState): number =>
  daysBetween(state.startDate, dayKey()) + 1;

/** Les `count` derniers jours, du plus ancien au plus récent. */
export const activityCalendar = (
  state: ProgressState,
  count = 35,
): { day: string; xp: number }[] => {
  const today = dayKey();
  const out: { day: string; xp: number }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    out.push({ day, xp: state.days[day] ?? 0 });
  }
  return out;
};

export type MasteryBreakdown = {
  /** Jamais rencontré. */
  neuf: number;
  /** Boîtes 1–2 : reconnu mais fragile. */
  fragile: number;
  /** Boîte 3 : en cours de consolidation. */
  enCours: number;
  /** Boîte 4 : mémorisé. */
  acquis: number;
  total: number;
};

export const masteryBreakdown = (
  state: ProgressState,
  domain: SrsDomain,
  allIds: string[],
): MasteryBreakdown => {
  const out: MasteryBreakdown = { neuf: 0, fragile: 0, enCours: 0, acquis: 0, total: allIds.length };
  for (const id of allIds) {
    const item = state.srs[srsKey(domain, id)];
    if (!item) out.neuf++;
    else if (item.box >= MAX_BOX) out.acquis++;
    else if (item.box >= 3) out.enCours++;
    else out.fragile++;
  }
  return out;
};

/** Items d'un domaine considérés comme acquis (boîte maximale). */
export const masteredIds = (state: ProgressState, domain: SrsDomain): string[] => {
  const prefix = `${domain}:`;
  return Object.entries(state.srs)
    .filter(([key, item]) => key.startsWith(prefix) && item.box >= MAX_BOX)
    .map(([key]) => key.slice(prefix.length));
};

/** Items déjà rencontrés, quel que soit leur niveau. */
export const seenIds = (state: ProgressState, domain: SrsDomain): string[] => {
  const prefix = `${domain}:`;
  return Object.keys(state.srs)
    .filter((key) => key.startsWith(prefix))
    .map((key) => key.slice(prefix.length));
};

/**
 * File de révision : d'abord les items dus (le plus en retard en tête),
 * puis les nouveautés, pour que l'étudiant revoie avant d'apprendre.
 */
export const buildReviewQueue = <T extends { id: string }>(
  state: ProgressState,
  domain: SrsDomain,
  items: T[],
  newPerSession = 10,
): T[] => {
  const today = dayKey();
  const due: { item: T; lateness: number; box: number }[] = [];
  const fresh: T[] = [];

  for (const item of items) {
    const srs = state.srs[srsKey(domain, item.id)];
    if (!srs) {
      fresh.push(item);
    } else if (srs.due <= today) {
      due.push({ item, lateness: daysBetween(srs.due, today), box: srs.box });
    }
  }

  due.sort((a, b) => b.lateness - a.lateness || a.box - b.box);
  return [...due.map((d) => d.item), ...fresh.slice(0, newPerSession)];
};

export const dueCount = (state: ProgressState, domain: SrsDomain, ids: string[]): number => {
  const today = dayKey();
  return ids.filter((id) => {
    const srs = state.srs[srsKey(domain, id)];
    return srs ? srs.due <= today : false;
  }).length;
};
