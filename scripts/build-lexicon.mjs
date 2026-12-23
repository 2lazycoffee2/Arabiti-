#!/usr/bin/env node
/* ──────────────────────────────────────────────────────────────────────────
   Relie les leçons et les histoires au lexique : `npm run build:lexicon`

   Une leçon validée ou une histoire lue fait entrer ses mots dans la file de
   révision. Encore faut-il savoir lesquels. Le calcul demande de charger tout
   le cours : on le fait ici une fois pour toutes, et l'application ne lit que
   le résultat (`src/data/lexicon.json`).

   Un mot n'est rattaché qu'à la première leçon où il apparaît, et seulement
   s'il ne dépasse pas le niveau de cette leçon.
────────────────────────────────────────────────────────────────────────── */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const data = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const load = (name) => JSON.parse(readFileSync(join(data, `${name}.json`), 'utf8'));
const RANK = { A1: 1, A2: 2, B1: 3 };

/** Forme de comparaison : sans la voyelle de cas, qui change selon la phrase. */
const stem = (word) =>
  word.normalize('NFC')
    .replace(/\u0671/g, '\u0627')
    .replace(/[\u0670\u0640]/g, '')
    .replace(/^\u0627[\u064E-\u0650]/, '\u0627')
    .replace(/[\u064B-\u0650\u0652]+$/, '')
    .replace(/\u064B\u0627$/, '')
    .replace(/\u064B$/, '');

/** Un mot du texte, avec et sans article ou préposition collés. */
function candidates(word) {
  const out = new Set([stem(word)]);
  const forms = [word];
  const lead = /^[\u0648\u0641][\u064E]/; // و ف
  if (lead.test(word)) forms.push(word.replace(lead, ''));
  for (const f of [...forms]) forms.push(f.replace(/^[\u0628\u0643][\u064E\u0650](?=\u0627\u0644)/, ''));
  for (const f of [...forms]) {
    const bare = f.replace(/^\u0644\u0650\u0644\u0652?/, '\u0627\u0644').replace(/^\u0627\u0644\u0652?/, '');
    // الشَّمْس : la shadda de la première lettre vient de l'article.
    forms.push(bare, bare.replace(/^([\u0621-\u064A])([\u064E-\u0650]?)\u0651/, '$1$2'));
    forms.push(f.replace(/^[\u0628\u0644\u0643][\u064E\u0650]/, ''));
  }
  for (const f of forms) if (f.replace(/[\u064B-\u0652]/g, '').length >= 2) out.add(stem(f));
  return out;
}

// Du plus simple au plus rare : ذَهَبَ « aller » (A1) passe avant ذَهَب « or » (B1).
const vocabulary = load('vocabulary').sort((a, b) => RANK[a.level] - RANK[b.level]);
const single = new Map();
const phrases = [];
for (const w of vocabulary) {
  const forms = [w.arabic, w.plural, w.present, w.feminine].filter(Boolean);
  for (const f of forms) {
    if (/\s/.test(f)) { if (f === w.arabic) phrases.push([f.split(/\s+/).map(stem).join(' '), w]); }
    else if (!single.has(stem(f))) single.set(stem(f), w);
  }
}

/** Fiches du lexique présentes dans un texte. */
function wordsOf(text) {
  const found = new Map();
  const tokens = text.normalize('NFC').match(/[\u0621-\u0652\u0670\u0671]+/g) ?? [];
  for (const token of tokens) {
    for (const c of candidates(token)) {
      const w = single.get(c);
      if (w) { found.set(w.id, w); break; }
    }
  }
  const flat = ` ${tokens.map(stem).join(' ')} `;
  for (const [phrase, w] of phrases) if (flat.includes(` ${phrase} `)) found.set(w.id, w);
  return [...found.values()];
}

const introduced = new Set();
const lessons = {};
for (const level of ['A1', 'A2', 'B1']) {
  for (const lesson of load(`lessons/${level.toLowerCase()}`)) {
    const ids = wordsOf(lesson.content)
      .filter((w) => RANK[w.level] <= RANK[level] && !introduced.has(w.id))
      .map((w) => w.id);
    ids.forEach((id) => introduced.add(id));
    lessons[lesson.id] = ids;
  }
}
const stories = Object.fromEntries(
  load('stories').map((s) => [s.id, wordsOf(s.segments.map((g) => g.arabic).join(' ')).map((w) => w.id)]),
);

writeFileSync(join(data, 'lexicon.json'), JSON.stringify({ lessons, stories }) + '\n');

const inStories = new Set(Object.values(stories).flat());
const covered = (level) => vocabulary.filter((w) => w.level === level && introduced.has(w.id)).length;
console.log(`✔ ${introduced.size} mots introduits par les leçons (A1 ${covered('A1')} · A2 ${covered('A2')} · B1 ${covered('B1')}), ${inStories.size} dans les histoires`);
