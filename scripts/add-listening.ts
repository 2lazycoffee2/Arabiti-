/* ──────────────────────────────────────────────────────────────────────────
   Fabrique des exercices d'écoute à partir des phrases d'histoires.

   Les textes suivis sont la seule source de phrases complètes déjà munies
   d'une traduction et d'un clip. On joue la phrase, on cache l'écrit, et on
   demande de choisir sa traduction parmi quatre.

   Le choix des leurres décide de la qualité de l'exercice. Pris au hasard,
   ils sont souvent éliminables sans rien comprendre — une phrase sur un chat
   au milieu de trois phrases sur l'aéroport. On les prend donc dans la même
   histoire, donc le même champ lexical : il faut réellement entendre pour
   trancher.
────────────────────────────────────────────────────────────────────────── */

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LESSONS = join(root, 'src', 'data', 'lessons.json');

type Segment = { arabic: string; translation: string };
type Histoire = { id: string; title: string; difficulty: string; segments: Segment[] };
type Exercice = Record<string, unknown>;
type Lecon = { id: string; title: string; category: string; exercises?: Exercice[] };

const stories: Histoire[] = JSON.parse(readFileSync(join(root, 'src/data/stories.json'), 'utf8'));
const lessons: Lecon[] = JSON.parse(readFileSync(LESSONS, 'utf8'));
const manifest = JSON.parse(readFileSync(join(root, 'src/data/audio-manifest.json'), 'utf8'));
const clips = new Set<string>(manifest.clips ?? []);

const hash = (text: string) => {
  let h = 0x811c9dc5;
  for (const c of text.normalize('NFC')) { h ^= c.codePointAt(0)!; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
};

/** Tirage reproductible : un même jeu de données donne les mêmes exercices. */
function melange<T>(liste: T[], graine: number): T[] {
  const out = [...liste];
  let s = graine;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Une leçon d'écoute par niveau, placée en fin de parcours de ce niveau.
const CIBLES: Record<string, string> = {
  Débutant: 'Débutant',
  Intermédiaire: 'Intermédiaire',
  Avancé: 'Avancé',
};

const nouvelles: Lecon[] = [];
let ajoutes = 0;

for (const [niveauHistoire, categorie] of Object.entries(CIBLES)) {
  const phrases = stories
    .filter((h) => h.difficulty === niveauHistoire)
    .flatMap((h) => h.segments.map((s) => ({ ...s, histoire: h.id })))
    .filter((s) => clips.has(hash(s.arabic)) && s.translation.length > 12);

  if (phrases.length < 8) {
    console.log(`   ${categorie} : seulement ${phrases.length} phrases avec clip, ignoré`);
    continue;
  }

  const choisies = melange(phrases, 7).slice(0, 10);
  const exercices: Exercice[] = choisies.map((p, i) => {
    // Leurres pris dans la même histoire : même champ lexical, donc il faut
    // écouter pour les écarter.
    const voisines = phrases
      .filter((q) => q.histoire === p.histoire && q.translation !== p.translation)
      .map((q) => q.translation);
    const ailleurs = phrases
      .filter((q) => q.histoire !== p.histoire)
      .map((q) => q.translation);
    const leurres = [...new Set([...melange(voisines, i + 1), ...melange(ailleurs, i + 2)])].slice(0, 3);
    return {
      type: 'listen',
      question: 'Écoutez, puis choisissez la traduction correcte.',
      audio: p.arabic,
      options: melange([p.translation, ...leurres], i + 3),
      answer: p.translation,
      meaning: p.translation,
      explanation: `La phrase entendue est ${p.arabic}`,
    };
  }).filter((e) => (e.options as string[]).length >= 3);

  ajoutes += exercices.length;
  nouvelles.push({
    id: `ecoute-${categorie.toLowerCase().replace('é', 'e')}`,
    category: categorie,
    title: 'Compréhension orale',
    description: 'Écouter une phrase sans la lire, et en saisir le sens.',
    content: [
      '## Écouter sans lire',
      '',
      "Jusqu'ici, chaque fois que vous entendiez une phrase, vous l'aviez",
      "aussi sous les yeux. C'est utile pour associer un son à une graphie,",
      'mais cela ne dit rien de votre compréhension : le texte faisait le',
      'travail.',
      '',
      '## Comment procéder',
      '',
      "Écoutez autant de fois que nécessaire — le bouton lent est là pour",
      'cela. Ne cherchez pas à reconnaître chaque mot : repérez les deux ou',
      'trois que vous connaissez, et déduisez le reste. Le texte écrit',
      "s'affiche après votre réponse.",
    ].join('\n'),
    exercises: exercices,
  } as unknown as Lecon);
}

writeFileSync(LESSONS, JSON.stringify([...lessons, ...nouvelles], null, 2) + '\n', 'utf8');
console.log(`✔ ${nouvelles.length} leçon(s) d'écoute, ${ajoutes} exercices`);
for (const l of nouvelles) console.log(`   ${l.id} — ${l.exercises?.length} questions (${l.category})`);
