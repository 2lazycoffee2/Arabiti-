#!/usr/bin/env node
/* ──────────────────────────────────────────────────────────────────────────
   Vérification du contenu : `npm run check:data`

   Attrape ce que la compilation ne voit pas : une réponse absente de ses
   propres choix, un diacritique impossible, un examen dont une version est
   plus longue que l'autre, un texte de leçon jamais utilisé, un mot en
   double, un lien vers une leçon qui n'existe plus.
────────────────────────────────────────────────────────────────────────── */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectTexts } from './audio-texts.mjs';
import { conjugateCommand, conjugatePast, conjugatePresent } from '../src/utils/conjugate.ts';
import { compareArabic } from '../src/utils/arabicCompare.ts';
import { judge } from '../src/utils/judge.ts';
import { gradeTrace } from '../src/utils/trace.ts';
import { SERIES, buildSeries } from '../src/utils/practice.ts';
import { audioHash as hash, practiceContext } from './practice-context.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (name) => JSON.parse(readFileSync(join(root, 'src/data', `${name}.json`), 'utf8'));

const problems = [];
const fail = (where, what) => problems.push(`${where} : ${what}`);

const LEVELS = ['A1', 'A2', 'B1'];
const ARABIC = /[\u0621-\u064A]/;
const LATIN = /[a-zA-Z]/;
const bare = (s) => s.normalize('NFC').replace(/[\u064B-\u0652\u0670\u0640]/g, '');
const twice = (list) => list.filter((x, i) => list.indexOf(x) !== i);

const walk = (value, path, visit) => {
  if (typeof value === 'string') visit(value, path);
  else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`, visit));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`, visit);
  }
};

/* ─── Écriture arabe : signes impossibles, caractères étrangers ────────── */

const V = '[\u064E\u064F\u0650]';
const T = '[\u064B\u064C\u064D]';
const SPELLING = [
  [/[\u0400-\u04FF\u0370-\u03FF]/, 'caractère cyrillique ou grec'],
  [/[کیہھچپگ]/, 'lettre perso-arabe'],
  [/[\u200E\u200F\u202A-\u202E]/, 'marque de direction invisible'],
  [/\u0651\u0652|\u0652\u0651/, 'shadda et sukūn sur la même lettre'],
  [new RegExp(`\u0652${V}|${V}\u0652|\u0652\u0652`), 'sukūn et voyelle sur la même lettre'],
  [new RegExp(`${V}${V}`), 'deux voyelles de suite'],
  [new RegExp(`${T}${T}|${T}${V}|${V}${T}`), 'tanwīn et voyelle cumulés'],
  [new RegExp(`\u064B(?![\u0627\u0649\u0629\\s])[\u0621-\u064A]|[\u064C\u064D][\u0621-\u064A]`), 'tanwīn au milieu d’un mot'],
  [/(?<![\p{L}\p{M}\u0640\u25CC])\p{M}(?=[\u0621-\u064A])/u, 'signe posé avant sa lettre'],
];

const FILES = [
  'course', 'vocabulary', 'expressions', 'synonyms', 'stories', 'alphabet', 'verbs',
  ...LEVELS.flatMap((l) => [`lessons/${l.toLowerCase()}`, `exams/${l.toLowerCase()}`]),
];
const sources = Object.fromEntries(FILES.map((name) => [name, load(name)]));

for (const [name, content] of Object.entries(sources)) {
  walk(content, name, (text, path) => {
    if (text !== text.normalize('NFC')) fail(path, 'texte non normalisé (NFC)');
    for (const [re, label] of SPELLING) {
      const hit = re.exec(text);
      if (hit) fail(path, `${label}, « ${text.slice(Math.max(0, hit.index - 15), hit.index + 15)} »`);
    }
  });
}

/* ─── Exercices, communs aux leçons, aux examens et aux histoires ──────── */

let exercises = 0;
const kinds = {};

function checkExercise(ex, where, { choices }) {
  exercises += 1;
  kinds[ex.type] = (kinds[ex.type] ?? 0) + 1;
  if (!ex.question) fail(where, 'consigne manquante');

  if (['qcm', 'fill', 'listen'].includes(ex.type)) {
    if (!ex.options?.includes(ex.answer)) fail(where, 'la bonne réponse n’est pas proposée');
    if (twice(ex.options ?? []).length) fail(where, 'réponse proposée deux fois');
    if ((ex.options ?? []).length < 2 || (choices && ex.options.length !== choices)) fail(where, `${ex.options?.length} réponses proposées`);
  }
  if (ex.type === 'fill' && ex.sentence?.split('___').length !== 2) fail(where, 'la phrase doit avoir un seul blanc');
  if (ex.type === 'listen' && !ARABIC.test(ex.audio ?? '')) fail(where, 'rien à écouter');
  if (ex.type === 'match') {
    const [left, right] = [ex.pairs.map((p) => p[0]), ex.pairs.map((p) => p[1])];
    if (ex.pairs.length < 3 || twice(left).length || twice(right).length) fail(where, 'paires ambiguës ou trop peu nombreuses');
  }
  if (ex.type === 'order') {
    const pool = [...ex.tokens];
    for (const t of ex.answer) {
      const i = pool.indexOf(t);
      if (i < 0) fail(where, `« ${t} » manque parmi les mots proposés`);
      else pool.splice(i, 1);
    }
  }
  if (ex.type === 'build' && ([...bare(ex.word)].length > 8 || !ex.meaning)) fail(where, 'mot trop long ou sens absent');
  if (['write', 'transform', 'dictation'].includes(ex.type) && !ARABIC.test(ex.answer ?? '')) fail(where, 'réponse arabe manquante');
  // Les voyelles étant facultatives, recopier l'énoncé suffirait à avoir juste.
  if (ex.type === 'transform' && bare(ex.source) === bare(ex.answer)) fail(where, 'la réponse ne diffère de l’énoncé que par ses voyelles');
}

/* ─── Cours ────────────────────────────────────────────────────────────── */

const lessonIds = [];
for (const { level, units } of sources.course) {
  const summary = units.flatMap((u) => u.lessons);
  const lessons = sources[`lessons/${level.toLowerCase()}`];
  lessonIds.push(...lessons.map((l) => l.id));
  if (summary.map((l) => l.id).join() !== lessons.map((l) => l.id).join()) fail(`course ${level}`, 'le sommaire ne correspond pas aux leçons');

  lessons.forEach((lesson, i) => {
    // L'identifiant ne dit pas le rang : une leçon insérée garde le sien, sinon
    // la progression des élèves pointerait vers une autre leçon.
    if (!new RegExp(`^${level.toLowerCase()}-\\d\\d$`).test(lesson.id)) fail(lesson.id, 'identifiant mal formé');
    const card = summary[i];
    if (card?.title !== lesson.title || card?.exercises !== lesson.exercises.length) fail(lesson.id, 'le sommaire est périmé');
    if (!lesson.content.includes('## ')) fail(lesson.id, 'cours sans section');
    if (lesson.exercises.length < 5) fail(lesson.id, `${lesson.exercises.length} exercices seulement`);

    const used = new Set();
    lesson.exercises.forEach((ex, n) => {
      const where = `${lesson.id} exercice ${n + 1}`;
      checkExercise(ex, where, {});
      if (!ex.explanation) fail(where, 'explication manquante');
      if (ex.text) used.add(ex.text);
      if (ex.text && !lesson.texts?.[ex.text]) fail(where, `texte « ${ex.text} » absent`);
    });
    for (const key of Object.keys(lesson.texts ?? {})) if (!used.has(key)) fail(lesson.id, `texte « ${key} » jamais utilisé`);
  });
}

for (const id of twice(lessonIds)) fail(id, 'identifiant de leçon en double');

/* ─── Examens ──────────────────────────────────────────────────────────── */

const facts = readFileSync(join(root, 'src/data/exams.ts'), 'utf8');
for (const level of LEVELS) {
  const exam = sources[`exams/${level.toLowerCase()}`];
  let questions = 0;
  for (const section of exam.sections) {
    for (const slot of section.slots) {
      const where = `examen ${level} ${section.id} ${slot.lesson}`;
      if (!lessonIds.includes(slot.lesson)) fail(where, 'leçon inconnue');
      const sizes = slot.variants.map((v) => v.exercises.length);
      if (sizes.length < 2 || new Set(sizes).size !== 1) fail(where, 'versions absentes ou de longueurs différentes');
      questions += sizes[0];
      slot.variants.forEach((v, i) => v.exercises.forEach((ex) => {
        checkExercise(ex, `${where} version ${i + 1}`, { choices: ['qcm', 'fill', 'listen'].includes(ex.type) ? 3 : undefined });
        if (!ex.explanation) fail(where, 'explication manquante');
      }));
    }
  }
  if (!facts.includes(`${level}: { questions: ${questions}, minutes: ${exam.minutes} }`)) {
    fail('data/exams.ts', `${level} compte ${questions} questions en ${exam.minutes} minutes`);
  }
}

/* ─── Lexique ──────────────────────────────────────────────────────────── */

const words = sources.vocabulary;
const themes = new Set([...readFileSync(join(root, 'src/data/themes.ts'), 'utf8').matchAll(/id: '([^']+)'/g)].map((m) => m[1]));
for (const id of twice(words.map((w) => w.id))) fail(`lexique ${id}`, 'identifiant en double');
for (const w of words) {
  const where = `lexique ${w.id} ${w.arabic}`;
  if (!LEVELS.includes(w.level)) fail(where, `niveau « ${w.level} »`);
  if (!themes.has(w.category)) fail(where, `thème « ${w.category} »`);
  if (!w.translation || w.translation !== w.translation.trim()) fail(where, 'traduction absente ou mal bornée');
  for (const form of [w.arabic, w.plural, w.present].filter(Boolean)) {
    if (LATIN.test(form)) fail(where, 'lettres latines');
    if (!/[\u064B-\u0652]/.test(form)) fail(where, 'mot sans voyelles');
  }
}
const seen = new Map();
for (const w of words) {
  const key = `${w.arabic}|${w.present ? 'verbe' : 'nom'}`;
  if (seen.has(key)) fail(`lexique ${w.id}`, `« ${w.arabic} » déjà présent (${seen.get(key)})`);
  seen.set(key, w.id);
}
// Partir du français suppose qu'une traduction ne désigne qu'un seul mot.
for (const t of new Set(twice(words.map((w) => w.translation.toLowerCase())))) fail('lexique', `deux mots se traduisent « ${t} »`);

/* ─── Liens entre les contenus ─────────────────────────────────────────── */

const wordIds = new Set(words.map((w) => w.id));
const lexicon = load('lexicon');
for (const [id, list] of Object.entries({ ...lexicon.lessons, ...lexicon.stories })) {
  for (const w of list) if (!wordIds.has(w)) fail(`lexicon ${id}`, `mot ${w} inconnu : relancez build:lexicon`);
}
for (const id of lessonIds) if (!lexicon.lessons[id]) fail(`lexicon ${id}`, 'leçon absente : relancez build:lexicon');

for (const s of sources.stories) {
  if (!LEVELS.includes(s.level)) fail(`histoire ${s.id}`, `niveau « ${s.level} »`);
  if (s.segments.some((g) => !ARABIC.test(g.arabic) || !g.translation)) fail(`histoire ${s.id}`, 'phrase incomplète');
  if (s.segments.some((g) => !/[\u064B-\u0652]/.test(g.arabic))) fail(`histoire ${s.id}`, 'phrase sans voyelles');
  if (s.questions.length < 2) fail(`histoire ${s.id}`, 'deux questions attendues');
  s.questions.forEach((q, i) => checkExercise(q, `histoire ${s.id} question ${i + 1}`, { choices: 3 }));
}

for (const e of sources.expressions) if (!e.context || !e.example || !e.exampleTranslation) fail(`expression ${e.id}`, 'fiche incomplète');
for (const v of twice(sources.verbs.map((x) => x.id))) fail(`verbe ${v}`, 'identifiant en double');

const letters = sources.alphabet.filter((l) => l.category === 'lettres');
if (letters.length !== 29) fail('alphabet', `${letters.length} lettres au lieu de 28 et la hamza`);
// Le son sert de réponse dans les jeux : deux lettres ne peuvent pas partager le même.
for (const sound of twice(letters.map((l) => l.sound))) fail('alphabet', `son « ${sound} » donné à deux lettres`);

/* ─── Moteur de conjugaison : les cas délicats ─────────────────────────── */

const byId = Object.fromEntries(sources.verbs.map((v) => [v.id, { ...v, root: [...v.root], vowels: v.vowels && [...v.vowels] }]));
const FORMS = [
  ['past', 'qaraʾ', '3mp', 'قَرَؤُوا'], ['past', 'qaraʾ', '3md', 'قَرَآ'], ['past', 'raʾa', '3mp', 'رَأَوْا'],
  ['past', 'raʾa', '3fs', 'رَأَتْ'], ['past', 'qal', '1s', 'قُلْتُ'], ['past', 'nam', '1p', 'نِمْنَا'],
  ['past', 'ja', '1s', 'جِئْتُ'], ['past', 'ja', '3mp', 'جَاؤُوا'], ['past', 'nasiya', '3fs', 'نَسِيَتْ'],
  ['past', 'nasiya', '3mp', 'نَسُوا'], ['past', 'daʿa', '1s', 'دَعَوْتُ'], ['past', 'daʿa', '3mp', 'دَعَوْا'],
  ['past', 'marr', '1s', 'مَرَرْتُ'], ['past', 'ahabb', '1s', 'أَحْبَبْتُ'], ['past', 'istataʿ', '1s', 'اِسْتَطَعْتُ'],
  ['past', 'ishtara', '1p', 'اِشْتَرَيْنَا'], ['past', 'intaha', '3fs', 'اِنْتَهَتْ'], ['past', 'ihtamm', '1s', 'اِهْتَمَمْتُ'],
  ['indicative', 'akal', '1s', 'آكُلُ'], ['indicative', 'wasal', '1s', 'أَصِلُ'], ['indicative', 'daʿa', '3mp', 'يَدْعُونَ'],
  ['indicative', 'nasiya', '2fs', 'تَنْسَيْنَ'], ['indicative', 'raʾa', '3ms', 'يَرَى'], ['indicative', 'arad', '1s', 'أُرِيدُ'],
  ['indicative', 'aʿta', '3mp', 'يُعْطُونَ'], ['indicative', 'ihtamm', '3ms', 'يَهْتَمُّ'], ['indicative', 'ja', '2fs', 'تَجِيئِينَ'],
  ['jussive', 'qal', '3ms', 'يَقُلْ'], ['jussive', 'raʾa', '1s', 'أَرَ'], ['jussive', 'daʿa', '3ms', 'يَدْعُ'],
  ['jussive', 'marr', '3ms', 'يَمُرَّ'], ['jussive', 'katab', '3mp', 'يَكْتُبُوا'], ['subjunctive', 'masha', '3ms', 'يَمْشِيَ'],
  ['command', 'akal', '2ms', 'كُلْ'], ['command', 'katab', '2fs', 'اُكْتُبِي'], ['command', 'jalas', '2ms', 'اِجْلِسْ'],
  ['command', 'wadaʿ', '2ms', 'ضَعْ'], ['command', 'ajab', '2ms', 'أَجِبْ'], ['command', 'masha', '2ms', 'اِمْشِ'],
];
for (const [mood, id, person, expected] of FORMS) {
  const verb = byId[id];
  if (!verb) { fail('conjugaison', `verbe « ${id} » absent`); continue; }
  const got = mood === 'past' ? conjugatePast(verb, person)
    : mood === 'command' ? conjugateCommand(verb, person)
      : conjugatePresent(verb, person, mood);
  if (got !== expected.normalize('NFC')) fail(`conjugaison ${id} ${mood} ${person}`, `« ${got} » au lieu de « ${expected} »`);
}

/* ─── Correction des réponses écrites ──────────────────────────────────── */

const WRITTEN = [
  ['كِتَابٌ جَدِيدٌ', 'كتاب جديد', true], ['كَيْفَ حَالُكَ؟', 'كيف حالك', true], ['أَنَا', 'انا', true],
  ['مَدْرَسَة', 'مدرسه', false], ['بَيْت', 'بنت', false], ['لَا، شُكْرًا', 'لا شكرا', true],
];
for (const [expected, given, accepted] of WRITTEN) {
  if (compareArabic(given, expected).accepted !== accepted) fail('correction', `« ${given} » pour « ${expected} » devrait être ${accepted ? 'accepté' : 'refusé'}`);
}

/* ─── Exercices tirés au sort : quarante séries par leçon ─────────────── */

const written = exercises;
const writtenKinds = { ...kinds };
const practice = practiceContext();
let drawnCount = 0;
let repeats = 0;
practice.lessons.forEach((lesson, rank) => {
  const ctx = practice.contextOf(rank);
  const own = new Set(lesson.exercises);
  const firsts = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const attempts = seed % 4 ? 2 : 0;
    const series = buildSeries(lesson, ctx, attempts, seed * 7919);
    const drawn = series.filter((e) => !own.has(e));
    const where = `${lesson.id} tirage ${seed}`;
    if (series.length < SERIES - (attempts ? 0 : 2)) fail(where, `${series.length} questions seulement`);
    if (drawn.length < 3) fail(where, `${drawn.length} question(s) tirée(s)`);
    if (attempts) firsts.add(JSON.stringify(drawn));
    for (const ex of drawn) {
      drawnCount += 1;
      checkExercise(ex, `${where} « ${ex.question} »`, {});
      if (!ex.explanation) fail(where, 'explication manquante');
      if (ex.audio && !ctx.spoken(ex.audio)) fail(where, `« ${ex.audio} » n’a pas de clip`);
      walk(ex, where, (text, path) => {
        for (const [re, label] of SPELLING) if (re.test(text)) fail(path, `${label}, « ${text} »`);
        if (/undefined|null|NaN/.test(text)) fail(path, `« ${text} »`);
      });
      // La bonne réponse doit être jugée bonne par le correcteur.
      const right = ex.type === 'match' ? Object.fromEntries(ex.pairs) : ex.type === 'build' ? [ex.word] : ex.answer;
      if (!judge(ex, right).correct) fail(where, `la réponse attendue est refusée : ${ex.question}`);
    }
  }
  repeats += 30 - firsts.size;
});
if (repeats) fail('tirages', `${repeats} série(s) identique(s) à une autre`);

/* ─── Tracé des lettres ────────────────────────────────────────────────── */

const models = load('strokes');
const DOTS = { baa: 1, taa: 2, thaa: 3, jeem: 1, khaa: 1, thaal: 1, zaay: 1, sheen: 3, daad: 1, zaa: 1, ghayn: 1, faa: 1, qaaf: 2, noon: 1, yaa: 2 };
/** Un tracé d'élève : le modèle, déplacé, réduit et tremblé. */
const byHand = (m, [k, dx, dy, shake]) => [...m.strokes, ...m.dots.map((d) => [d])]
  .map((s) => s.map(([x, y], i) => [x * k + dx + shake * Math.sin(i * 1.7), y * k + dy + shake * Math.cos(i * 2.3)]));
for (const { id } of letters) {
  const m = models[id];
  if (!m?.strokes.length) { fail(`tracé ${id}`, 'modèle absent'); continue; }
  if (m.dots.length !== (DOTS[id] ?? 0)) fail(`tracé ${id}`, `${m.dots.length} point(s) dans le modèle`);
  for (const [free, hand] of [[false, [1, 0, 0, 1.5]], [true, [1, 0, 0, 1]], [true, [0.45, 30, 8, 0.8]]]) {
    const v = gradeTrace(m, byHand(m, hand), free, models);
    if (!v.ok) fail(`tracé ${id}`, `bon tracé refusé : ${v.message}`);
  }
  const half = [m.strokes[0].slice(0, Math.floor(m.strokes[0].length * 0.6)), ...m.dots.map((d) => [d])];
  if (gradeTrace(m, half, false).ok) fail(`tracé ${id}`, 'une lettre à moitié tracée est acceptée');
  // De mémoire, aucune autre lettre ne doit passer pour celle-ci.
  for (const other of letters) {
    if (other.id === id || !models[other.id]) continue;
    if (gradeTrace(m, byHand(models[other.id], [1, 0, 0, 0]), true, models).ok) fail(`tracé ${id}`, `accepte un ${other.letter}`);
  }
}

/* ─── Audio ────────────────────────────────────────────────────────────── */

const manifest = load('audio-manifest');
const spoken = collectTexts();
const missing = [
  ...spoken.clips.filter((t) => !manifest.clips.includes(hash(t))),
  ...spoken.dialogues.filter((t) => !(manifest.dialogues ?? []).includes(hash(t))),
];
if (missing.length) fail('audio', `${missing.length} texte(s) sans clip, dont « ${missing[0].slice(0, 60)} » : lancez build:audio`);

/* ─── Bilan ────────────────────────────────────────────────────────────── */

if (problems.length) {
  console.error(`✘ ${problems.length} problème(s)\n`);
  for (const p of problems.slice(0, 60)) console.error(`  • ${p}`);
  if (problems.length > 60) console.error(`  … et ${problems.length - 60} autres`);
  process.exit(1);
}
const production = ['write', 'transform', 'dictation', 'order', 'build'].reduce((n, k) => n + (writtenKinds[k] ?? 0), 0);
console.log('✔ Contenu vérifié');
console.log(`  ${lessonIds.length} leçons, 3 examens, ${sources.stories.length} histoires, ${written} exercices dont ${Math.round((production / written) * 100)} % de production`);
console.log(`  ${drawnCount} exercices tirés au sort vérifiés`);
console.log(`  ${words.length} mots (${LEVELS.map((l) => `${l} ${words.filter((w) => w.level === l).length}`).join(', ')}), ${sources.verbs.length} verbes`);
