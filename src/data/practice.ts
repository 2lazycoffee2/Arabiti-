/* Ce dont le tirage d'exercices a besoin. Chargé à part : le lexique et les
   verbes pèsent plus lourd que la leçon elle-même. */

import vocabulary from './vocabulary.json';
import alphabet from './alphabet.json';
import LEXICON from './lexicon.json';
import { VERBS } from './verbs';
import { LESSONS, loadLessons } from './course';
import { LEVELS } from '../types/lesson';
import type { Exercise, Level } from '../types/lesson';
import type { AlphabetEntry } from '../types/alphabet';
import type { Word } from '../types/word';
import { buildSeries } from '../utils/practice';
import type { PracticeContext } from '../utils/practice';
import { hasAudio } from '../utils/speech';

const byId = new Map((vocabulary as Word[]).map((w) => [w.id, w]));
const letters = (alphabet as AlphabetEntry[]).filter((l) => l.category === 'lettres');
const verbs = VERBS.map((v) => ({ ...v, meaning: v.french.infinitive }));

const wordsOf = (id: string) =>
  ((LEXICON.lessons as Record<string, string[]>)[id] ?? []).flatMap((w) => byId.get(w) ?? []);

/** Prépare les séries d'un niveau, et de ce qui le précède. */
export async function loadSeries(level: Level): Promise<(id: string, attempts: number, seed: number) => Exercise[]> {
  const known = LEVELS.slice(0, LEVELS.indexOf(level) + 1);
  const lessons = (await Promise.all(known.map(loadLessons))).flat();
  const ordered = LESSONS.flatMap((ref) => lessons.find((l) => l.id === ref.id) ?? []);
  return (id, attempts, seed) => {
    const rank = ordered.findIndex((l) => l.id === id);
    const ctx: PracticeContext = { lessons: ordered.slice(0, rank + 1), wordsOf, letters, verbs, spoken: hasAudio };
    return buildSeries(ordered[rank], ctx, attempts, seed);
  };
}
