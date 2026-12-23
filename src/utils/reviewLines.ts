/* ──────────────────────────────────────────────────────────────────────────
   Tout l'arabe d'une leçon, mis à plat pour un relecteur : les exemples et
   les tableaux du cours, les textes, puis les réponses des exercices.
────────────────────────────────────────────────────────────────────────── */

import type { Exercise, Lesson } from '../types/lesson.ts';

/** `arabic` : chaque passage à part, pour pouvoir l'écouter seul. */
export type ReviewLine = { part: string; arabic: string[]; french: string };

const ARABIC = /[\u0621-\u064A]{2}/;
const plain = (s: string) => s.replace(/\*\*/g, '').replace(/^[-#>\s]+/, '').trim();

/** Une ligne de cours mêle les deux langues : on montre l'arabe, et la ligne
 *  entière à côté, pour juger l'explication en même temps. */
const arabicOf = (s: string): string[] =>
  (s.match(/[\u0600-\u06FF][\u0600-\u06FF\s…]*[\u0600-\u06FF]/g) ?? []).map((x) => x.trim()).filter((x) => ARABIC.test(x));

function courseLines(content: string): ReviewLine[] {
  const out: ReviewLine[] = [];
  let part = 'Le cours';
  for (const raw of content.split('\n')) {
    if (raw.startsWith('## ')) { part = plain(raw); continue; }
    if (/^\|[\s:|-]+\|$/.test(raw)) continue;
    const text = raw.startsWith('|')
      ? raw.split('|').map(plain).filter(Boolean).join(' | ')
      : plain(raw);
    const example = /^\*\*([^*]+)\*\* — (.+)$/.exec(raw.replace(/^-\s*/, ''));
    const arabic = example ? [example[1]] : arabicOf(text);
    if (arabic.length) out.push({ part, arabic, french: example ? plain(example[2]) : text });
  }
  return out;
}

function exerciseLine(ex: Exercise): { arabic: string[]; french: string } | null {
  switch (ex.type) {
    case 'fill': return { arabic: [ex.sentence.replace('___', ex.answer)], french: ex.question };
    case 'qcm': return ARABIC.test(ex.answer) || ARABIC.test(ex.question)
      ? { arabic: ARABIC.test(ex.answer) ? [ex.answer] : arabicOf(ex.question), french: `${ex.question} ${ex.answer}` } : null;
    case 'order': return { arabic: [ex.answer.join(' ')], french: ex.question };
    case 'match': return { arabic: ex.pairs.map(([a]) => a), french: ex.pairs.map(([a, b]) => `${a} = ${b}`).join(' ; ') };
    case 'build': return { arabic: [ex.word], french: ex.meaning };
    case 'write': return { arabic: [ex.answer], french: `${ex.prompt}${ex.accept ? ` Aussi accepté\u00A0: ${ex.accept.join(' ; ')}.` : ''}` };
    case 'transform': return { arabic: [ex.source, ex.answer], french: ex.instruction };
    case 'listen': return { arabic: [ex.audio], french: `${ex.question} ${ex.answer}` };
    case 'dictation': return { arabic: [ex.audio], french: ex.meaning ?? ex.question };
  }
}

export function reviewLines(lesson: Lesson): ReviewLine[] {
  return [
    ...courseLines(lesson.content),
    ...Object.values(lesson.texts ?? {}).map((t) => ({ part: 'Le texte', arabic: [t.arabic], french: t.translation })),
    ...lesson.exercises.flatMap((ex) => {
      const line = exerciseLine(ex);
      return line && line.arabic.some((a) => ARABIC.test(a)) ? [{ part: 'Les exercices', ...line }] : [];
    }),
  ];
}
