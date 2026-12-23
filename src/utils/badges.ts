/* ──────────────────────────────────────────────────────────────────────────
   Badges.

   Chaque badge expose `current` et `target` : l'interface peut donc afficher
   « 7 / 10 » et une barre de progression, au lieu d'une simple icône grisée
   dont on ne sait pas à quelle distance on se trouve.
────────────────────────────────────────────────────────────────────────── */

import type { ProgressState } from './progress';
import { currentStreak, masteryBreakdown, isLessonPassed } from './progress';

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

export type BadgeContext = {
  /** Identifiants de leçon regroupés par catégorie. */
  lessonsByCategory: Record<string, string[]>;
  totalLessons: number;
  totalStories: number;
  /** Les listes d'identifiants, pour ne compter que des items qui existent
   *  encore : un identifiant hérité d'une version antérieure des données ne
   *  doit pas gonfler un badge. */
  letterIds: string[];
  vocabIds: string[];
  verbIds: string[];
};

const unlocked = (b: Badge) => b.current >= b.target;

export const isUnlocked = unlocked;

export function computeBadges(state: ProgressState, ctx: BadgeContext): Badge[] {
  const passed = (ids: string[]) =>
    ids.filter((id) => isLessonPassed(state.lessons[id])).length;

  const allLessonIds = Object.values(ctx.lessonsByCategory).flat();
  const perfectQuiz = state.quizzes.filter((q) => q.total > 0 && q.score === q.total).length;
  const studyHours = state.studySeconds / 3600;

  const letters = masteryBreakdown(state, 'letter', ctx.letterIds).acquis;
  const words = masteryBreakdown(state, 'vocab', ctx.vocabIds).acquis;
  const verbs = masteryBreakdown(state, 'verb', ctx.verbIds).acquis;

  const badges: Badge[] = [
    /* ── Parcours ─────────────────────────────────────────────────────── */
    {
      id: 'first-lesson',
      icon: 'seed',
      title: 'Premiers pas',
      desc: 'Valider une première leçon',
      current: Math.min(passed(allLessonIds), 1),
      target: 1,
      group: 'Parcours',
    },
    {
      id: 'beginner-path',
      icon: 'path',
      title: 'Bases posées',
      desc: 'Valider toutes les leçons du niveau Débutant',
      current: passed(ctx.lessonsByCategory['Débutant'] ?? []),
      target: (ctx.lessonsByCategory['Débutant'] ?? []).length,
      group: 'Parcours',
    },
    {
      id: 'grammar-path',
      icon: 'compass',
      title: 'Grammairien',
      desc: 'Valider toutes les leçons du niveau Intermédiaire',
      current: passed(ctx.lessonsByCategory['Intermédiaire'] ?? []),
      target: (ctx.lessonsByCategory['Intermédiaire'] ?? []).length,
      group: 'Parcours',
    },
    {
      id: 'graduate',
      icon: 'summit',
      title: 'Diplômé',
      desc: 'Valider la totalité des leçons',
      current: passed(allLessonIds),
      target: ctx.totalLessons,
      group: 'Parcours',
    },
    {
      id: 'reader',
      icon: 'book',
      title: 'Lecteur',
      desc: 'Terminer 5 histoires bilingues',
      current: Math.min(state.stories.length, 5),
      target: 5,
      group: 'Parcours',
    },

    /* ── Mémoire ──────────────────────────────────────────────────────── */
    {
      id: 'alphabet',
      icon: 'script',
      title: 'Alphabet',
      desc: 'Mémoriser durablement toutes les lettres',
      current: letters,
      target: ctx.letterIds.length,
      group: 'Mémoire',
    },
    {
      id: 'lexicon-25',
      icon: 'facet',
      title: 'Lexique',
      desc: 'Mémoriser 25 mots de vocabulaire',
      current: Math.min(words, 25),
      target: 25,
      group: 'Mémoire',
    },
    {
      id: 'lexicon-60',
      icon: 'lattice',
      title: 'Grand lexique',
      desc: 'Mémoriser 60 mots de vocabulaire',
      current: Math.min(words, 60),
      target: 60,
      group: 'Mémoire',
    },
    {
      id: 'conjugator',
      icon: 'weave',
      title: 'Conjugueur',
      desc: 'Mémoriser 5 verbes et leurs conjugaisons',
      current: Math.min(verbs, 5),
      target: 5,
      group: 'Mémoire',
    },
    {
      id: 'flawless',
      icon: 'target',
      title: 'Sans faute',
      desc: 'Terminer un quiz de conjugaison sans aucune erreur',
      current: Math.min(perfectQuiz, 1),
      target: 1,
      group: 'Mémoire',
    },

    /* ── Régularité ───────────────────────────────────────────────────── */
    {
      id: 'streak-7',
      icon: 'flame',
      title: 'Assidu',
      desc: '7 jours d’affilée',
      current: Math.min(currentStreak(state), 7),
      target: 7,
      group: 'Régularité',
    },
    {
      id: 'streak-30',
      icon: 'bolt',
      title: 'Infatigable',
      desc: '30 jours d’affilée',
      current: Math.min(currentStreak(state), 30),
      target: 30,
      group: 'Régularité',
    },
    {
      id: 'marathon',
      icon: 'crescent',
      title: 'Marathonien',
      desc: '10 heures d’étude cumulées',
      current: Math.min(Math.floor(studyHours), 10),
      target: 10,
      group: 'Régularité',
    },
  ];

  // Un badge dont la cible est nulle (catégorie vide) n'a pas de sens.
  return badges.filter((b) => b.target > 0);
}
