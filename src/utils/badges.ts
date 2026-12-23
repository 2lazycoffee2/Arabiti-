/* ──────────────────────────────────────────────────────────────────────────
   Badges.

   Chaque badge expose `current` et `target` : l'interface peut donc afficher
   « 7 / 10 » et une barre de progression, au lieu d'une simple icône grisée
   dont on ne sait pas à quelle distance on se trouve.
────────────────────────────────────────────────────────────────────────── */

import type { ProgressState } from './progress';
import { isLessonPassed, longestStreak, masteryBreakdown } from './progress';
import { LESSONS } from '../data/course';
import { LEVELS } from '../types/lesson';
import type { Level } from '../types/lesson';
import type { GlyphName } from '../utils/glyphTable';

export type Badge = {
  id: string;
  /** Nom d'un pictogramme du jeu, voir components/Glyph.tsx. */
  icon: GlyphName;
  title: string;
  /** Condition d'obtention, formulée pour l'étudiant. */
  desc: string;
  current: number;
  target: number;
  group: 'Parcours' | 'Mémoire' | 'Régularité';
};

const unlocked = (b: Badge) => b.current >= b.target;

export const isUnlocked = unlocked;

/** Les listes d'identifiants servent à ne compter que des éléments qui
 *  existent encore : un reste d'une ancienne version ne gonfle pas un badge. */
export type BadgeContext = {
  letterIds: string[];
  vocabIds: string[];
  verbIds: string[];
  storyIds: string[];
};

export function computeBadges(state: ProgressState, ctx: BadgeContext): Badge[] {
  const passed = LESSONS.filter((l) => isLessonPassed(state.lessons[l.id])).length;
  const letters = masteryBreakdown(state, 'letter', ctx.letterIds).acquis;
  const words = masteryBreakdown(state, 'vocab', ctx.vocabIds).acquis;
  const verbs = masteryBreakdown(state, 'verb', ctx.verbIds).acquis;
  const stories = state.stories.filter((id) => ctx.storyIds.includes(id)).length;
  const perfect = state.quizzes.filter((q) => q.kind === 'conjugaison' && q.total > 0 && q.score === q.total).length;
  const hours = Math.floor(state.studySeconds / 3600);
  const streak = longestStreak(state);

  const badge = (
    group: Badge['group'], id: string, icon: GlyphName, title: string, desc: string, current: number, target: number,
  ): Badge => ({ id, icon, title, desc, group, current: Math.min(current, target), target });

  const levelIcon: Record<Level, GlyphName> = { A1: 'path', A2: 'compass', B1: 'summit' };

  return [
    badge('Parcours', 'first-lesson', 'seed', 'Premier pas', 'Valider une leçon', passed, 1),
    ...LEVELS.map((level) =>
      badge('Parcours', `exam-${level}`, levelIcon[level], `Niveau ${level}`, `Réussir l’examen ${level}`, state.exams[level]?.passedAt ? 1 : 0, 1)),
    badge('Parcours', 'graduate', 'arch', 'Parcours complet', `Valider les ${LESSONS.length} leçons`, passed, LESSONS.length),
    badge('Parcours', 'reader', 'book', 'Lecteur', 'Lire dix histoires', stories, 10),

    badge('Mémoire', 'alphabet', 'script', 'Alphabet', 'Mémoriser toutes les lettres', letters, ctx.letterIds.length),
    badge('Mémoire', 'lexicon-50', 'facet', 'Cinquante mots', 'Mémoriser 50 mots', words, 50),
    badge('Mémoire', 'lexicon-250', 'lattice', 'Lexique solide', 'Mémoriser 250 mots', words, 250),
    badge('Mémoire', 'lexicon-1000', 'spark', 'Mille mots', 'Mémoriser 1 000 mots', words, 1000),
    badge('Mémoire', 'conjugator', 'weave', 'Conjugueur', 'Mémoriser vingt verbes', verbs, 20),
    badge('Mémoire', 'flawless', 'target', 'Sans faute', 'Réussir une série de conjugaison sans erreur', perfect, 1),

    badge('Régularité', 'streak-7', 'flame', 'Une semaine', 'Travailler 7 jours d’affilée', streak, 7),
    badge('Régularité', 'streak-30', 'bolt', 'Un mois', 'Travailler 30 jours d’affilée', streak, 30),
    badge('Régularité', 'marathon', 'crescent', 'Dix heures', 'Cumuler 10 heures d’étude', hours, 10),
  ];
}
