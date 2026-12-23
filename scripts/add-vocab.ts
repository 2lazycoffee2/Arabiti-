/* ──────────────────────────────────────────────────────────────────────────
   Ajout de mots au vocabulaire : `npx tsx scripts/add-vocab.ts <fichier.tsv>`

   Le fichier donne une ligne par mot :
       arabe <TAB> français <TAB> thème <TAB> niveau

   La translittération n'est jamais saisie à la main : elle est produite par
   le même moteur que l'application, sinon deux conventions coexistent — on
   a déjà eu trois orthographes différentes du même mot dans ce fichier.

   Le script refuse d'écrire si un seul mot pose problème : un lot à moitié
   intégré est plus difficile à rattraper qu'un lot rejeté. Sur de gros lots
   thématiques, `--ignorer-doublons` laisse passer les mots déjà connus en
   les listant, car un recouvrement est normal et n'est pas une faute.
────────────────────────────────────────────────────────────────────────── */

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transliterateArabic, stripTashkeel } from '../src/utils/arabic';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FICHIER = join(root, 'src', 'data', 'vocabulary.json');

type Mot = {
  id: string;
  arabic: string;
  transliteration: string;
  translation: string;
  category: string;
  level: string;
};

const NIVEAUX = new Set(['débutant', 'intermédiaire', 'avancé']);

/** Retire le tanwīn final : forme sous laquelle un mot se cite. */
const pausal = (mot: string) => mot.normalize('NFC').replace(/[\u064B-\u064D]$/, '');
const VOYELLE = /[\u064B-\u0652]/;
const ARABE = /^[\u0621-\u0652\u0640\u0671\s]+$/;

const ignorerDoublons = process.argv.includes('--ignorer-doublons');
const source = process.argv.find((a, i) => i >= 2 && !a.startsWith('--'));
if (!source) {
  console.error('Usage : npx tsx scripts/add-vocab.ts <fichier.tsv>');
  process.exit(1);
}

const existants: Mot[] = JSON.parse(readFileSync(FICHIER, 'utf8'));
// La comparaison se fait sur le squelette : مَدْرَسَة et مدرسة sont le même mot.
const dejaLa = new Map(existants.map((m) => [stripTashkeel(m.arabic), m.id]));
const dejaTraduit = new Map(existants.map((m) => [m.translation.toLowerCase(), m.id]));

let prochainId = Math.max(...existants.map((m) => Number(m.id.slice(1)))) + 1;

const erreurs: string[] = [];
const ignores: string[] = [];
const nouveaux: Mot[] = [];

const lignes = readFileSync(source, 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'));

for (const [i, ligne] of lignes.entries()) {
  const ou = `ligne ${i + 1}`;
  const [arabic, translation, category, level] = ligne.split('\t').map((c) => c?.trim() ?? '');

  if (!arabic || !translation || !category || !level) {
    erreurs.push(`${ou} : quatre colonnes attendues — « ${ligne.slice(0, 40)} »`);
    continue;
  }
  if (!ARABE.test(arabic)) {
    erreurs.push(`${ou} « ${arabic} » : caractères non arabes dans la colonne arabe`);
    continue;
  }
  if (!VOYELLE.test(arabic)) {
    // Sans voyelles, l'élève ne peut ni lire le mot ni l'entendre correctement.
    erreurs.push(`${ou} « ${arabic} » : mot non vocalisé`);
    continue;
  }
  if (!NIVEAUX.has(level)) {
    erreurs.push(`${ou} « ${arabic} » : niveau « ${level} » inconnu`);
    continue;
  }

  const nu = stripTashkeel(pausal(arabic));
  const cle = translation.toLowerCase();
  const connu = dejaLa.get(nu) ?? dejaTraduit.get(cle);
  if (connu) {
    if (ignorerDoublons) { ignores.push(`${arabic} (${connu})`); continue; }
    erreurs.push(`${ou} « ${arabic} » : déjà présent (${connu})`);
    continue;
  }

  const mot: Mot = {
    id: `v${prochainId++}`,
    // Forme de citation pausale, comme dans un dictionnaire : le tanwīn
    // final appartient à la phrase, pas au mot isolé. On l'enlève ici
    // plutôt que de compter sur la saisie, qui finit toujours par varier.
    arabic: pausal(arabic),
    transliteration: transliterateArabic(pausal(arabic)),
    translation,
    category,
    level,
  };
  dejaLa.set(nu, mot.id);
  dejaTraduit.set(cle, mot.id);
  nouveaux.push(mot);
}

if (erreurs.length) {
  console.error(`❌ ${erreurs.length} problème(s), rien n'a été écrit :\n`);
  erreurs.slice(0, 25).forEach((e) => console.error('   • ' + e));
  if (erreurs.length > 25) console.error(`   … et ${erreurs.length - 25} autres`);
  process.exit(1);
}

writeFileSync(FICHIER, JSON.stringify([...existants, ...nouveaux], null, 2) + '\n', 'utf8');

const parTheme = new Map<string, number>();
for (const m of nouveaux) parTheme.set(m.category, (parTheme.get(m.category) ?? 0) + 1);

if (ignores.length) {
  console.log(`   ${ignores.length} déjà connus, ignorés : ${ignores.slice(0, 6).join(', ')}${ignores.length > 6 ? '…' : ''}`);
}
console.log(`✔ ${nouveaux.length} mots ajoutés — le fichier en compte ${existants.length + nouveaux.length}`);
console.log('   ' + [...parTheme].map(([t, n]) => `${t} +${n}`).join(' · '));
console.log('\n   Échantillon :');
for (const m of nouveaux.slice(0, 5)) {
  console.log(`     ${m.arabic.padEnd(16)} ${m.transliteration.padEnd(18)} ${m.translation}`);
}
