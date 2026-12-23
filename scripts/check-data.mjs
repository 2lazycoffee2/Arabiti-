#!/usr/bin/env node
/* ──────────────────────────────────────────────────────────────────────────
   Vérification du contenu pédagogique : `npm run check:data`

   Ce script attrape les erreurs qui s'étaient accumulées dans les données et
   qui ne se voient pas à la compilation :
   - caractères cyrilliques ou perso-arabes au milieu de l'arabe ;
   - mots de vocabulaire présents deux fois ;
   - réponse d'exercice absente de ses propres options ;
   - traduction française avec un mot dupliqué (« tu vas vas ») ;
   - prononciations ambiguës dans les jeux de l'alphabet.
────────────────────────────────────────────────────────────────────────── */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (name) => JSON.parse(readFileSync(join(root, 'src/data', `${name}.json`), 'utf8'));

const problems = [];
const fail = (msg) => problems.push(msg);

/* ─── 1. Jeux de caractères ────────────────────────────────────────────── */

// Cyrillique, grec, et variantes perso-arabes : invisibles à l'œil, mais elles
// cassent la recherche, la comparaison de chaînes et parfois le rendu.
const FORBIDDEN = [
  [/[Ѐ-ӿ]/, 'caractère cyrillique'],
  [/[Ͱ-Ͽ]/, 'caractère grec'],
  [/[کیہھچپگ]/, 'lettre perso-arabe (ک ی ہ ھ چ پ گ)'],
];

const walk = (value, path, visit) => {
  if (typeof value === 'string') visit(value, path);
  else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`, visit));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`, visit);
  }
};

const DATA_FILES = ['lessons', 'vocabulary', 'conjugations', 'expressions', 'stories', 'alphabet', 'synonyms'];
for (const name of DATA_FILES) {
  walk(load(name), name, (text, path) => {
    for (const [re, label] of FORBIDDEN) {
      const hit = re.exec(text);
      if (hit) fail(`${path} : ${label} « ${hit[0]} » dans « ${text.slice(0, 60)}… »`);
    }
  });
}

/* ─── 2. Vocabulaire ───────────────────────────────────────────────────── */

/* Un exercice d'écoute sans clip est injouable : on vérifie donc que le son
   existe, avec le même hachage que l'application et le générateur. */
const manifest = JSON.parse(readFileSync(join(root, 'src', 'data', 'audio-manifest.json'), 'utf8'));
const clips = new Set(manifest.clips ?? []);
const hash = (text) => {
  let h = 0x811c9dc5;
  for (const c of text.normalize('NFC')) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
};

const vocab = load('vocabulary');
let recyclage = '';
const avertissements = [];
const avertir = (m) => avertissements.push(m);
const seenWord = new Map();
const LEVELS = new Set(['débutant', 'intermédiaire', 'avancé']);

for (const w of vocab) {
  if (seenWord.has(w.arabic)) {
    fail(`vocabulaire : « ${w.arabic} » apparaît deux fois (${seenWord.get(w.arabic)} et ${w.id})`);
  }
  seenWord.set(w.arabic, w.id);

  for (const field of ['arabic', 'transliteration', 'translation', 'category', 'level']) {
    if (!w[field]) fail(`vocabulaire ${w.id} : champ « ${field} » manquant`);
  }
  if (w.level && !LEVELS.has(w.level)) fail(`vocabulaire ${w.id} : niveau « ${w.level} » inconnu`);
  if (/[a-zA-Z]/.test(w.arabic)) fail(`vocabulaire ${w.id} : lettres latines dans le champ arabe`);
  // Un mot sans voyelles ne peut être ni lu par un débutant ni translittéré :
  // « لا » donnait « l » parce que le moteur ne voyait qu'un lām isolé.
  if (!/[\u064B-\u0652]/.test(w.arabic)) fail(`vocabulaire ${w.id} « ${w.arabic} » : mot non vocalisé`);
  // Forme de citation pausale, comme dans un dictionnaire : le tanwīn final
  // appartient à la phrase, pas au mot isolé.
  if (/[\u064B-\u064D]$/.test(w.arabic)) fail(`vocabulaire ${w.id} « ${w.arabic} » : tanwīn final, citer en forme pausale`);
  if (w.translation !== w.translation.trim()) fail(`vocabulaire ${w.id} : espace superflue`);
}

const vocabIds = vocab.map((w) => w.id);
if (new Set(vocabIds).size !== vocabIds.length) fail('vocabulaire : identifiants en double');

/* ─── 3. Exercices ─────────────────────────────────────────────────────── */

const lessons = load('lessons');
let exerciseCount = 0;

for (const lesson of lessons) {
  if (!lesson.exercises?.length) { fail(`${lesson.id} : aucun exercice`); continue; }

  lesson.exercises.forEach((ex, i) => {
    exerciseCount++;
    const where = `${lesson.id}[${i + 1}]`;
    const type = ex.type ?? 'qcm';

    if (!ex.question) fail(`${where} : consigne manquante`);
    if (!ex.explanation) fail(`${where} : explication manquante`);

    if (type === 'qcm' || type === 'fill') {
      if (!Array.isArray(ex.options) || ex.options.length < 2) {
        fail(`${where} : au moins deux options attendues`);
      } else {
        if (!ex.options.includes(ex.answer)) {
          fail(`${where} : la réponse n'est pas dans les options`);
        }
        if (new Set(ex.options).size !== ex.options.length) fail(`${where} : options en double`);
      }
      if (type === 'fill' && !ex.sentence?.includes('___')) {
        fail(`${where} : la phrase à trou ne contient pas « ___ »`);
      }
    } else if (type === 'order') {
      const tokens = [...(ex.tokens ?? [])].sort().join('|');
      const answer = [...(ex.answer ?? [])].sort().join('|');
      if (tokens !== answer) fail(`${where} : jetons et réponse ne correspondent pas`);
    } else if (type === 'match') {
      if (!Array.isArray(ex.pairs) || ex.pairs.length < 3) fail(`${where} : trois paires minimum`);
      else {
        const fr = ex.pairs.map((p) => p[1]);
        if (new Set(fr).size !== fr.length) fail(`${where} : deux paires ont la même traduction`);
      }
    } else if (type === 'build') {
      if (!/[\u0621-\u064A]/.test(ex.word ?? '')) fail(`${where} : mot arabe manquant`);
      if (!ex.meaning) fail(`${where} : sens du mot manquant`);
      // La construction doit rester faisable : au-delà de 7 tuiles, l'exercice
      // devient du rangement plutôt que de l'orthographe.
      if (ex.word && [...ex.word.replace(/[\u064B-\u0652\u0670]/g, '')].length > 7) {
        fail(`${where} : mot trop long pour une construction par lettres`);
      }
    } else if (type === 'write') {
      if (!/[\u0621-\u064A]/.test(ex.answer ?? '')) fail(`${where} : réponse arabe manquante`);
      if (!ex.prompt) fail(`${where} : invite en français manquante`);
    } else if (type === 'listen') {
      if (!/[\u0621-\u064A]/.test(ex.audio ?? '')) fail(`${where} : phrase arabe à jouer manquante`);
      if (!Array.isArray(ex.options) || ex.options.length < 3) fail(`${where} : au moins trois propositions`);
      if (!ex.options?.includes(ex.answer)) fail(`${where} : la réponse n'est pas dans les propositions`);
      // Sans clip, l'exercice est injouable : c'est le seul type dont tout
      // dépend d'un fichier produit hors de l'application.
      if (!clips.has(hash(ex.audio ?? ''))) fail(`${where} : aucun clip audio pour « ${ex.audio} »`);
    } else if (type === 'transform') {
      if (!/[\u0621-\u064A]/.test(ex.source ?? '')) fail(`${where} : forme de départ manquante`);
      if (!/[\u0621-\u064A]/.test(ex.answer ?? '')) fail(`${where} : forme attendue manquante`);
      if (!ex.instruction) fail(`${where} : consigne de transformation manquante`);
      if (ex.source === ex.answer) fail(`${where} : la réponse est identique au départ`);
    } else {
      fail(`${where} : type « ${type} » inconnu`);
    }
  });
}

/* ─── 4. Conjugaisons ──────────────────────────────────────────────────── */

const verbs = load('conjugations');
const REFLEXIVE = new Set(['nous', 'vous', 'me', 'te', 'se']);
let formCount = 0;

for (const verb of verbs) {
  for (const field of ['arabic', 'root', 'translation', 'type', 'typeLabel', 'level']) {
    if (!verb[field]) fail(`verbe ${verb.id} : champ « ${field} » manquant`);
  }
  for (const [tense, numbers] of Object.entries(verb.conjugations)) {
    for (const [number, persons] of Object.entries(numbers)) {
      for (const [person, form] of Object.entries(persons)) {
        formCount++;
        const where = `${verb.id}.${tense}.${number}.${person}`;
        if (!form.ar || !/[؀-ۿ]/.test(form.ar)) fail(`${where} : forme arabe manquante`);
        if (!form.fr) fail(`${where} : traduction manquante`);
        if (form.ar?.includes(' - ')) fail(`${where} : arabe et français encore dans le même champ`);
        // Repère les traductions abîmées par un chercher-remplacer.
        const dup = /\b(\w+)\s+\1\b/.exec(form.fr ?? '');
        if (dup && !REFLEXIVE.has(dup[1])) fail(`${where} : mot répété — « ${form.fr} »`);
      }
    }
  }
}

/* ─── 5. Expressions ───────────────────────────────────────────────────── */

for (const e of load('expressions')) {
  for (const field of ['arabic', 'transliteration', 'translation', 'context', 'category']) {
    if (!e[field]) fail(`expression ${e.id} : champ « ${field} » manquant`);
  }
  if (e.example && !e.exampleTranslation) {
    fail(`expression ${e.id} : exemple sans traduction`);
  }
}

/* ─── 6. Alphabet ──────────────────────────────────────────────────────── */

const alphabet = load('alphabet');
const coreLetters = alphabet.filter((l) => l.category === 'Lettres');
const realLetters = coreLetters.filter((l) => l.id !== 'hamza');
if (realLetters.length !== 28) {
  fail(`alphabet : ${realLetters.length} lettres hors hamza, 28 attendues`);
}

// Les jeux proposent la prononciation comme réponse : deux lettres partageant
// la même rendraient plusieurs options correctes simultanément.
const seenSound = new Map();
for (const l of coreLetters) {
  if (seenSound.has(l.pronunciation)) {
    fail(`alphabet : prononciation « ${l.pronunciation} » partagée par ${seenSound.get(l.pronunciation)} et ${l.id}`);
  }
  seenSound.set(l.pronunciation, l.id);
}
for (const l of alphabet) {
  if (!l.transliteration) fail(`alphabet ${l.id} : translittération manquante`);
  if (l.pronunciation !== l.pronunciation.trim()) fail(`alphabet ${l.id} : espace superflue`);
}

/* ─── 7. Synonymes ─────────────────────────────────────────────────────── */

for (const g of load('synonyms')) {
  const n = g.words?.length ?? 0;
  if (n < 2) fail(`synonymes ${g.id} : au moins deux mots attendus`);
  if (g.transliterations?.length !== n) fail(`synonymes ${g.id} : translittérations incomplètes`);
  if (g.translations?.length !== n) fail(`synonymes ${g.id} : traductions incomplètes`);
  if (!g.theme) fail(`synonymes ${g.id} : thème manquant`);
}

/* ─── 8. Histoires ─────────────────────────────────────────────────────── */

for (const s of load('stories')) {
  if (!s.segments?.length) fail(`histoire ${s.id} : aucun segment`);
  s.segments?.forEach((seg, i) => {
    if (!seg.arabic) fail(`histoire ${s.id}[${i}] : texte arabe manquant`);
    if (!seg.translation) fail(`histoire ${s.id}[${i}] : traduction manquante`);
  });
}

/* ─── 8. Séquences de diacritiques impossibles ─────────────────────────── */

// Beaucoup d'erreurs de saisie arabe sont invisibles à l'écran mais illégales
// dans le système vocalique : une lettre ne peut pas porter à la fois une
// shadda et un sukūn, ni deux voyelles.
const FATHA = '\u064E', DAMMA = '\u064F', KASRA = '\u0650';
const SUKUN = '\u0652', SHADDA = '\u0651';
const FATHATAN = '\u064B', DAMMATAN = '\u064C', KASRATAN = '\u064D';
const HARAKA = `[${FATHA}${DAMMA}${KASRA}]`;
const TANWEEN = `[${FATHATAN}${DAMMATAN}${KASRATAN}]`;
const DIAC_RANGE = '\u0610-\u061A\u064B-\u065F\u0670';
const LETTER_RANGE = '\u0621-\u063A\u0641-\u064A';

const DIACRITIC_RULES = [
  [new RegExp(`${SHADDA}${SUKUN}|${SUKUN}${SHADDA}`), 'shadda et sukūn sur la même lettre'],
  [new RegExp(`${SUKUN}${HARAKA}|${HARAKA}${SUKUN}`), 'sukūn et voyelle sur la même lettre'],
  [new RegExp(`${SUKUN}${SUKUN}`), 'deux sukūn de suite'],
  [new RegExp(`${HARAKA}${HARAKA}`), 'deux voyelles de suite'],
  [new RegExp(`${TANWEEN}${TANWEEN}|${TANWEEN}${HARAKA}|${HARAKA}${TANWEEN}`), 'tanwīn et voyelle cumulés'],
  // Le tanwīn fatḥa s'écrit normalement devant un alif muet : كِتَابًا.
  [new RegExp(`${FATHATAN}(?![\u0627\u0649\u0629])[${LETTER_RANGE}]|[${DAMMATAN}${KASRATAN}][${LETTER_RANGE}]`), 'tanwīn suivi d’une lettre'],
  [new RegExp(`^[${DIAC_RANGE}]`), 'commence par un diacritique'],
];

// عمرو garde un wāw muet pour ne pas se confondre avec عُمَر : exception reçue.
const SPELLING_EXCEPTIONS = ['عَمْرٍو', 'عَمْرٌو', 'عَمْرو'];

const seenSequence = new Set();
for (const name of DATA_FILES) {
  walk(load(name), name, (text, path) => {
    if (text !== text.normalize('NFC')) {
      fail(`${path} : chaîne non normalisée en NFC (deux encodages possibles du même mot)`);
    }
    if (text.includes('___')) return; // fragments de phrases à trou
    for (const word of text.split(/[^\u0621-\u0652\u0670\u0671]+/)) {
      if (word.length < 2) continue;
      // Le mot peut porter un proclitique : وَعَمْرٍو compte aussi.
      if (SPELLING_EXCEPTIONS.some((w) => word.endsWith(w))) continue;
      for (const [re, label] of DIACRITIC_RULES) {
        const key = `${path}|${word}|${label}`;
        if (re.test(word) && !seenSequence.has(key)) {
          seenSequence.add(key);
          fail(`${path} : « ${word} » — ${label}`);
        }
      }
    }
  });
}

/* ─── Rapport ──────────────────────────────────────────────────────────── */

if (problems.length) {
  console.error(`\n❌ ${problems.length} problème(s) :\n`);
  problems.forEach((p) => console.error('   • ' + p));
  process.exit(1);
}

console.log('✔ Contenu vérifié');
console.log(`   ${lessons.length} leçons · ${exerciseCount} exercices (tous expliqués)`);
/* L'ordre d'affichage se lit dans l'identifiant : un intrus se glissait
   silencieusement en tête de son niveau. */
for (const l of lessons) {
  if (!/-l\d+$/.test(l.id)) fail(`leçon ${l.id} : identifiant hors convention « …-l<numéro> »`);
}

/* ─── Recyclage du vocabulaire ───────────────────────────────────────────
   Un mot vu une seule fois n'est pas appris, il est croisé. Ce contrôle
   n'échoue pas — il mesure, parce que le recyclage se corrige en écrivant
   des textes, pas en changeant du code. Il donne le chiffre à suivre.
   ───────────────────────────────────────────────────────────────────── */
{
  const squelette = (m) => m.normalize('NFC')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/[^\u0621-\u064A]/g, '');

  const parForme = new Map(vocab.map((w) => [squelette(w.arabic), w.id]));
  const vues = new Map();

  for (const histoire of load('stories')) {
    for (const seg of histoire.segments ?? []) {
      for (const brut of (seg.arabic ?? '').split(/\s+/)) {
        const f = squelette(brut);
        if (f.length < 2) continue;
        // L'alef de l'accusatif subsiste une fois les voyelles ôtées
        // (دَجَاجًا → دجاجا) : sans lui, presque aucun complément ne
        // rejoignait sa fiche.
        const sansArticle = f.replace(/^(?:[وفبكل]?ال|لل)/, '');
        const candidats = [
          f, sansArticle, f.replace(/^[وفبكلس]/, ''),
          f.replace(/ا$/, ''), sansArticle.replace(/ا$/, ''),
        ];
        const id = candidats.map((c) => parForme.get(c)).find(Boolean);
        if (id) vues.set(id, (vues.get(id) ?? 0) + 1);
      }
    }
  }

  const rencontres = vues.size;
  const rares = [...vues.values()].filter((n) => n < 3).length;
  const part = rencontres ? Math.round((rares / rencontres) * 100) : 0;
  recyclage = `${rencontres}/${vocab.length} mots en contexte, ${part} % vus moins de 3 fois`;
  if (part > 60) {
    avertir(`recyclage faible : ${part} % des mots des histoires sont vus moins de 3 fois`);
  }
}

if (avertissements.length) {
  console.log('');
  for (const a of avertissements) console.log(`⚠  ${a}`);
  console.log('');
}
console.log(`   ${vocab.length} mots · ${verbs.length} verbes · ${formCount} formes conjuguées`);
console.log(`   recyclage : ${recyclage}`);
console.log(`   ${alphabet.length} entrées d'alphabet · ${load('expressions').length} expressions · ${load('stories').length} histoires`);
