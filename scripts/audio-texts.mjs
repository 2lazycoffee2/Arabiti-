#!/usr/bin/env node
/* ──────────────────────────────────────────────────────────────────────────
   Tous les textes que l'application sait lire à voix haute.

   La liste sert à deux endroits : `build_audio.py` synthétise ce qui manque,
   `check-audio.mjs` vérifie que rien ne manque. Elle s'appuie sur les mêmes
   fonctions que l'interface, pour qu'un bouton d'écoute ne reste pas muet.
────────────────────────────────────────────────────────────────────────── */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { conjugatePast } from '../src/utils/conjugate.ts';
import { isDialogue } from '../src/utils/dialogue.ts';
import { practiceAudio } from '../src/utils/practice.ts';
import { isArabicOnly, isMarkOnly } from '../src/utils/richText.ts';

const data = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const load = (name) => JSON.parse(readFileSync(join(data, `${name}.json`), 'utf8'));
const LEVELS = ['a1', 'a2', 'b1'];

const letters = (s) => s.replace(/[^\u0621-\u064A\u0671]/g, '').length;

/** Un exemple de leçon se lit s'il forme une syllabe (بَ) ou au moins un mot :
 *  pas une lettre nue, pas une forme d'écriture (ـبـ), pas une énumération. */
const isSyllable = (s) => /^[\u0621-\u064A][\u064E-\u0650]$/.test(s);
const isReadable = (s) => isSyllable(s) ||
  isArabicOnly(s) && !isMarkOnly(s) && !/[\u0640_…/0-9٠-٩]/.test(s) &&
  letters(s) >= 2 && s.split(/[\s،]+/).some((w) => letters(w) >= 2) && s.length <= 170;

/** Exemples d'une leçon : passages en gras et cellules de tableau. */
function* examples(markdown) {
  for (const m of markdown.matchAll(/\*\*(.+?)\*\*/g)) yield m[1].trim();
  for (const line of markdown.split('\n')) {
    if (line.startsWith('|')) for (const cell of line.split('|')) yield cell.replace(/\*\*/g, '').trim();
  }
}

export function collectTexts() {
  const clips = new Set();
  const dialogues = new Set();
  const add = (text) => {
    const t = (text ?? '').normalize('NFC').trim();
    if (t) (isDialogue(t) ? dialogues : clips).add(t);
  };
  const addExercise = (ex) => { if (ex.audio) add(ex.audio); };

  add('مَرْحَبًا، كَيْفَ حَالُكَ؟'); // aperçu des voix, page Profil
  practiceAudio().forEach(add); // nombres et heures des exercices tirés au sort
  for (const l of load('alphabet')) { add(l.nameArabic); add(l.example.arabic); }
  for (const w of load('vocabulary')) add(w.arabic);
  for (const e of load('expressions')) add(e.arabic);
  for (const v of load('verbs')) {
    add(conjugatePast({ root: [...v.root], form: v.form, vowels: v.vowels ? [...v.vowels] : undefined }, '3ms'));
  }
  for (const s of load('stories')) s.segments.forEach((g) => add(g.arabic));

  for (const level of LEVELS) {
    for (const lesson of load(`lessons/${level}`)) {
      for (const text of examples(lesson.content)) if (isReadable(text)) add(text);
      Object.values(lesson.texts ?? {}).forEach((t) => add(t.arabic));
      lesson.exercises.forEach(addExercise);
    }
    for (const section of load(`exams/${level}`).sections) {
      for (const slot of section.slots) {
        for (const variant of slot.variants) {
          if (variant.passage) add(variant.passage.arabic);
          variant.exercises.forEach(addExercise);
        }
      }
    }
  }
  return { clips: [...clips], dialogues: [...dialogues] };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.stdout.write(JSON.stringify(collectTexts()));
}
