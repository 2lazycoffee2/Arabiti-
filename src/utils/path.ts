/* Où en est l'élève dans le parcours ? */

import { LESSONS, lessonsOf } from '../data/course';
import type { LessonRef } from '../data/course';
import { LEVELS } from '../types/lesson';
import type { Level } from '../types/lesson';
import { isLessonPassed } from './progress';
import type { ProgressState } from './progress';

/** Un niveau est acquis par son examen, ou par toutes ses leçons. */
export const isLevelDone = (state: ProgressState, level: Level): boolean =>
  Boolean(state.exams[level]?.passedAt) ||
  lessonsOf(level).every((l) => isLessonPassed(state.lessons[l.id]));

/** Le premier niveau qui n'est pas encore acquis. */
export const currentLevel = (state: ProgressState): Level =>
  LEVELS.find((lv) => !isLevelDone(state, lv)) ?? 'B1';

/** La leçon à faire maintenant : la première non validée du niveau en cours. */
export const nextLesson = (state: ProgressState): LessonRef | undefined => {
  const level = currentLevel(state);
  return (
    lessonsOf(level).find((l) => !isLessonPassed(state.lessons[l.id])) ??
    LESSONS.find((l) => !isLessonPassed(state.lessons[l.id]))
  );
};

/** L'élève a-t-il déjà fait quelque chose ? */
export const hasStarted = (state: ProgressState): boolean =>
  Object.keys(state.lessons).length > 0 ||
  Object.keys(state.srs).length > 0 ||
  Object.keys(state.exams).length > 0;
