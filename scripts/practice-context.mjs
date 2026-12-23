/* Le même contexte que `src/data/practice.ts`, pour les scripts. */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { conjugatePast } from '../src/utils/conjugate.ts';

const data = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const load = (name) => JSON.parse(readFileSync(join(data, `${name}.json`), 'utf8'));

export const audioHash = (text) => {
  let h = 0x811c9dc5;
  for (const c of text.normalize('NFC')) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
};

/** Toutes les leçons dans l'ordre, et de quoi tirer des exercices pour chacune. */
export function practiceContext() {
  const lessons = ['a1', 'a2', 'b1'].flatMap((l) => load(`lessons/${l}`));
  const words = new Map(load('vocabulary').map((w) => [w.id, w]));
  const lexicon = load('lexicon').lessons;
  const clips = new Set(load('audio-manifest').clips);
  const verbs = load('verbs').map((v) => {
    const spec = { ...v, root: [...v.root], vowels: v.vowels && [...v.vowels] };
    return { ...spec, past: conjugatePast(spec, '3ms'), meaning: v.french.infinitive };
  });
  const shared = {
    wordsOf: (id) => (lexicon[id] ?? []).flatMap((w) => words.get(w) ?? []),
    letters: load('alphabet').filter((l) => l.category === 'lettres'),
    verbs,
    spoken: (text) => clips.has(audioHash(text.trim())),
  };
  return { lessons, contextOf: (rank) => ({ ...shared, lessons: lessons.slice(0, rank + 1) }) };
}
