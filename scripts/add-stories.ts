/* ──────────────────────────────────────────────────────────────────────────
   Ajout d'histoires : `npx tsx scripts/add-stories.ts <fichier.json>`

   Le fichier donne un tableau d'histoires sans identifiant ni romanisation :
   les deux sont produits ici. La romanisation vient du moteur de
   l'application, pour qu'un texte ne contredise jamais la fiche du mot
   qu'il emploie — c'est déjà arrivé, avec trois conventions coexistantes.

   Le script affiche en fin de course le recyclage apporté par le lot :
   combien de mots du vocabulaire chaque texte fait revenir. C'est la seule
   mesure qui dise si une histoire sert à apprendre ou seulement à lire.
────────────────────────────────────────────────────────────────────────── */

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transliterateArabic } from '../src/utils/arabic';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FICHIER = join(root, 'src', 'data', 'stories.json');
const VOCAB = join(root, 'src', 'data', 'vocabulary.json');

type Segment = { arabic: string; romanization?: string; translation: string };
type Histoire = { id?: string; title: string; difficulty: string; segments: Segment[] };

const NIVEAUX = new Set(['Débutant', 'Intermédiaire', 'Avancé']);

const squelette = (m: string) =>
  m.normalize('NFC')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/[^\u0621-\u064A]/g, '');

const source = process.argv[2];
if (!source) {
  console.error('Usage : npx tsx scripts/add-stories.ts <fichier.json>');
  process.exit(1);
}

const existantes: Histoire[] = JSON.parse(readFileSync(FICHIER, 'utf8'));
const vocab: { id: string; arabic: string }[] = JSON.parse(readFileSync(VOCAB, 'utf8'));
const parForme = new Map(vocab.map((w) => [squelette(w.arabic), w.id]));

const lot: Histoire[] = JSON.parse(readFileSync(source, 'utf8'));
const erreurs: string[] = [];
let prochain = Math.max(...existantes.map((h) => Number(h.id!.slice(1)))) + 1;

const titresPris = new Set(existantes.map((h) => h.title));

for (const [i, h] of lot.entries()) {
  const ou = `histoire ${i + 1}`;
  if (!h.title || !h.segments?.length) { erreurs.push(`${ou} : titre ou segments manquants`); continue; }
  if (!NIVEAUX.has(h.difficulty)) { erreurs.push(`${ou} : niveau « ${h.difficulty} » inconnu`); continue; }
  if (titresPris.has(h.title)) { erreurs.push(`${ou} : titre déjà utilisé`); continue; }

  for (const [j, seg] of h.segments.entries()) {
    if (!seg.arabic?.trim()) erreurs.push(`${ou}, segment ${j + 1} : arabe vide`);
    if (!seg.translation?.trim()) erreurs.push(`${ou}, segment ${j + 1} : traduction vide`);
    if (!/[\u064B-\u0652]/.test(seg.arabic ?? '')) {
      erreurs.push(`${ou}, segment ${j + 1} : texte non vocalisé`);
    }
  }
  h.id = `s${prochain++}`;
  titresPris.add(h.title);
  for (const seg of h.segments) {
    seg.arabic = seg.arabic.normalize('NFC');
    seg.romanization = transliterateArabic(seg.arabic);
  }
}

if (erreurs.length) {
  console.error(`❌ ${erreurs.length} problème(s), rien n'a été écrit :\n`);
  erreurs.slice(0, 20).forEach((e) => console.error('   • ' + e));
  process.exit(1);
}

writeFileSync(FICHIER, JSON.stringify([...existantes, ...lot], null, 2) + '\n', 'utf8');

console.log(`✔ ${lot.length} histoire(s) ajoutée(s) — ${existantes.length + lot.length} au total\n`);
for (const h of lot) {
  const vus = new Set<string>();
  for (const seg of h.segments) {
    for (const brut of seg.arabic.split(/\s+/)) {
      const f = squelette(brut);
      const id = [f, f.replace(/^(?:[وفبكل]?ال|لل)/, ''), f.replace(/^[وفبكلس]/, '')]
        .map((c) => parForme.get(c)).find(Boolean);
      if (id) vus.add(id);
    }
  }
  console.log(`   ${h.id}  ${h.segments.length} segments · ${vus.size} mots du vocabulaire — ${h.title.slice(0, 48)}`);
}
