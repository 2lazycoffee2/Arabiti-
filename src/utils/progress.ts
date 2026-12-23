/* ──────────────────────────────────────────────────────────────────────────
   Suivi de l'étudiant.

   Un seul objet dans localStorage (`arabiti-progress`) regroupe tout :
   historique d'activité, XP, révisions espacées, résultats de quiz. Avant,
   le profil lisait des clés (`pa-streak`, `pa-study-time`…) que rien
   n'écrivait jamais : les statistiques affichées étaient donc fictives.
────────────────────────────────────────────────────────────────────────── */

import { safeGetJSON, safeSetJSON, safeGetItem, safeRemoveItem } from './storage.ts';
import { migrateLessonIds, REMOVED_WORDS } from './migration.ts';
import type { Level } from '../types/lesson.ts';

export const PROGRESS_KEY = 'arabiti-progress';
const PROGRESS_VERSION = 3;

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

/** Notes d'un examen, en pourcentage par épreuve. */
export type ExamAttempt = {
  at: string;
  /** Note globale, sur 100. */
  score: number;
  passed: boolean;
  sections: Record<string, number>;
  /** Le sujet tiré, pour que la tentative suivante en propose un autre. */
  seed: number;
};

export type ExamRecord = {
  best: number;
  /** Jour de la première réussite. */
  passedAt?: string;
  /** Les dix dernières tentatives. */
  attempts: ExamAttempt[];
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
  exams: Partial<Record<Level, ExamRecord>>;
  /** Lettres déjà tracées de mémoire. */
  traced: string[];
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
  exams: {},
  traced: [],
});

/** Complète un état partiel ou issu d'une version antérieure. */
export const normalize = (raw: Partial<ProgressState> | null): ProgressState => {
  const base = emptyProgress();
  if (!raw || typeof raw !== 'object') return base;
  const srs = { ...(raw.srs ?? {}) };
  let lessons = raw.lessons ?? {};
  if ((raw.version ?? 0) < 3) {
    // Version 3 : le cours a été réorganisé en A1, A2, B1 et le lexique refait.
    lessons = migrateLessonIds(lessons);
    for (const id of REMOVED_WORDS) delete srs[srsKey('vocab', id)];
  }
  return {
    ...base,
    ...raw,
    version: PROGRESS_VERSION,
    startDate: raw.startDate || base.startDate,
    days: raw.days ?? {},
    srs,
    lessons,
    stories: Array.isArray(raw.stories) ? raw.stories : [],
    quizzes: Array.isArray(raw.quizzes) ? raw.quizzes.slice(-50) : [],
    exams: raw.exams ?? {},
    traced: Array.isArray(raw.traced) ? raw.traced : [],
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
      if (typeof id !== 'string' || (domain === 'vocab' && REMOVED_WORDS.includes(id))) continue;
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

  // La toute première version ne notait qu'une liste de leçons terminées. On
  // leur donne un score juste suffisant : validées, mais à refaire si besoin.
  const legacyLessons = safeGetJSON<unknown>('pa-progress-lessons', null);
  if (Array.isArray(legacyLessons)) {
    const old = Object.fromEntries(
      legacyLessons
        .filter((id): id is string => typeof id === 'string')
        .map((id) => [id, { bestScore: 8, total: 10, attempts: 1, lastAt: today }]),
    );
    state.lessons = { ...migrateLessonIds(old), ...state.lessons };
  }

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
  examPassed: 100,
  reviewCorrect: 3,
  reviewWrong: 1,
  quizCorrect: 3,
  letterTraced: 2,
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

/**
 * Fait entrer des mots rencontrés dans la file de révision. Ils partent en
 * boîte 1, pas 0 : ils ont été vus, pas appris. Un mot déjà suivi n'est pas
 * touché, pour ne pas effacer un historique plus avancé.
 */
const meetWords = (srs: Record<string, SrsItem>, ids: string[]): Record<string, SrsItem> => {
  const today = dayKey();
  const next = { ...srs };
  for (const id of ids) {
    const key = srsKey('vocab', id);
    next[key] ??= {
      box: 1, due: addDays(today, BOX_INTERVALS[1]), seen: 1, correct: 0, lapses: 0, lastAt: today,
    };
  }
  return next;
};

/** Enregistre une série complète. À la première validation, le vocabulaire
 *  nouveau de la leçon rejoint les révisions. */
export const recordLessonAttempt = (
  state: ProgressState,
  lessonId: string,
  score: number,
  total: number,
  vocabIds: string[] = [],
): ProgressState => {
  const prev = state.lessons[lessonId];
  // Une leçon enrichie depuis la dernière fois change de total : l'ancien
  // record n'est comparable qu'en proportion.
  const keepBest = prev && prev.bestScore / prev.total > score / total;
  const result: LessonResult = {
    bestScore: keepBest ? prev.bestScore : score,
    total: keepBest ? prev.total : total,
    attempts: (prev?.attempts ?? 0) + 1,
    lastAt: dayKey(),
  };
  const firstPass = !isLessonPassed(prev) && isLessonPassed(result);
  return withActivity(
    {
      ...state,
      lessons: { ...state.lessons, [lessonId]: result },
      srs: firstPass ? meetWords(state.srs, vocabIds) : state.srs,
    },
    score * XP.exercise + (firstPass ? XP.lessonPassed : 0),
  );
};

export const recordExam = (
  state: ProgressState,
  level: Level,
  attempt: Omit<ExamAttempt, 'at'>,
): ProgressState => {
  const prev = state.exams[level];
  const at = dayKey();
  const firstPass = attempt.passed && !prev?.passedAt;
  const record: ExamRecord = {
    best: Math.max(prev?.best ?? 0, attempt.score),
    ...(prev?.passedAt || attempt.passed ? { passedAt: prev?.passedAt ?? at } : {}),
    attempts: [...(prev?.attempts ?? []), { ...attempt, at }].slice(-10),
  };
  return withActivity(
    { ...state, exams: { ...state.exams, [level]: record } },
    firstPass ? XP.examPassed : XP.exercise * 5,
  );
};

export const recordQuizRun = (state: ProgressState, run: Omit<QuizRun, 'at'>): ProgressState =>
  withActivity(
    { ...state, quizzes: [...state.quizzes, { ...run, at: dayKey() }].slice(-50) },
    run.score * XP.quizCorrect,
  );

/** Marque une histoire comme lue. Ses mots rejoignent les révisions : c'est en
 *  contexte qu'un mot prend un sens, et pas seulement une traduction. */
export const readStory = (
  state: ProgressState,
  storyId: string,
  vocabIds: string[] = [],
): ProgressState => {
  if (state.stories.includes(storyId)) return state;
  return withActivity(
    { ...state, stories: [...state.stories, storyId], srs: meetWords(state.srs, vocabIds) },
    XP.story,
  );
};

/** Une lettre tracée de mémoire. */
export const traceLetter = (state: ProgressState, id: string): ProgressState =>
  withActivity(
    state.traced.includes(id) ? state : { ...state, traced: [...state.traced, id] },
    XP.letterTraced,
  );

/* ─── Lectures dérivées ────────────────────────────────────────────────── */

/** Seuil de validation d'une leçon : 80 % de bonnes réponses. */
export const LESSON_PASS_RATIO = 0.8;

export const isLessonPassed = (result: LessonResult | undefined): boolean =>
  Boolean(result?.total) && result!.bestScore / result!.total >= LESSON_PASS_RATIO;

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

/** Nombre d'items à revoir aujourd'hui, parmi `ids` ou dans tout le domaine. */
export const dueCount = (state: ProgressState, domain: SrsDomain, ids?: string[]): number => {
  const today = dayKey();
  const keys = ids
    ? ids.map((id) => srsKey(domain, id))
    : Object.keys(state.srs).filter((key) => key.startsWith(`${domain}:`));
  return keys.filter((key) => state.srs[key] && state.srs[key].due <= today).length;
};
