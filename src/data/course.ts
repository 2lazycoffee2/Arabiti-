/* ──────────────────────────────────────────────────────────────────────────
   Le parcours.

   Le sommaire (`course.json`) est léger et toujours chargé. Le contenu des
   leçons pèse vingt fois plus : il est découpé par niveau et chargé à
   l'ouverture d'une leçon, puis gardé en mémoire.
────────────────────────────────────────────────────────────────────────── */

import raw from './course.json';
import { LEVELS } from '../types/lesson';
import type { CourseLevel, Lesson, LessonSummary, Level, Unit } from '../types/lesson';

export const COURSE = raw as CourseLevel[];

export type LessonRef = LessonSummary & {
  level: Level;
  unit: Unit;
  /** Rang dans le niveau, à partir de 1. */
  number: number;
};

/** Toutes les leçons, dans l'ordre du parcours. */
export const LESSONS: LessonRef[] = COURSE.flatMap(({ level, units }) => {
  let number = 0;
  return units.flatMap((unit) =>
    unit.lessons.map((lesson) => ({ ...lesson, level, unit, number: ++number })),
  );
});

export const lessonRef = (id: string | undefined): LessonRef | undefined =>
  LESSONS.find((l) => l.id === id);

export const lessonsOf = (level: Level): LessonRef[] => LESSONS.filter((l) => l.level === level);

/** Ce qu'on sait faire à la fin de chaque niveau. */
export const LEVEL_INFO: Record<Level, { name: string; goal: string }> = {
  A1: {
    name: 'Découverte',
    goal: 'Lire l’arabe vocalisé, se présenter, décrire son entourage et sa journée.',
  },
  A2: {
    name: 'Survie',
    goal: 'Raconter au passé, parler de ses projets, se débrouiller en voyage et chez le médecin.',
  },
  B1: {
    name: 'Autonomie',
    goal: 'Donner son avis, enchaîner ses idées, lire un article sans voyelles.',
  },
};

export const isLevel = (value: string): value is Level => (LEVELS as string[]).includes(value);

const LOADERS: Record<Level, () => Promise<{ default: unknown }>> = {
  A1: () => import('./lessons/a1.json'),
  A2: () => import('./lessons/a2.json'),
  B1: () => import('./lessons/b1.json'),
};

const cache = new Map<Level, Lesson[]>();

/** Contenu d'un niveau s'il est déjà en mémoire. */
export const loadedLessons = (level: Level): Lesson[] | undefined => cache.get(level);

export const loadLessons = async (level: Level): Promise<Lesson[]> => {
  const known = cache.get(level);
  if (known) return known;
  const lessons = (await LOADERS[level]()).default as Lesson[];
  cache.set(level, lessons);
  return lessons;
};
