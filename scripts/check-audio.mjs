#!/usr/bin/env node
/* ──────────────────────────────────────────────────────────────────────────
   Contrôle des clips audio : `npm run check:audio`

   Tous les fichiers annoncés doivent exister. Un échantillon est ensuite
   mesuré, pour attraper trois pièges déjà rencontrés :
   1. des fichiers valides mais muets (un filtre ffmpeg mal placé) ;
   2. des clips tronqués (rognage de silence trop agressif) ;
   3. une voix mate. Certains modèles plafonnent à 11 kHz : la crête paraît
      normale, mais une emphatique (ط ص ض ق) ne se distingue plus d'une
      consonne simple. Il faut mesurer les aigus.

   `--tout` mesure chaque fichier : comptez plusieurs minutes.
────────────────────────────────────────────────────────────────────────── */

import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO = join(root, 'public', 'audio');
const manifest = JSON.parse(readFileSync(join(root, 'src/data/audio-manifest.json'), 'utf8'));

const SAMPLE = process.argv.includes('--tout') ? Infinity : 120;
const SILENT_DB = -35;
const CLIP_DB = -0.2;
const MIN_SECONDS = 0.12;
const MAX_SECONDS = 60;
/** Énergie minimale au-dessus de 8 kHz, en dB sous la crête. */
const MIN_TREBLE_DB = -45;

const problems = [];
const folders = [
  ...manifest.voices.map((v) => ({ name: v.id, expected: manifest.clips })),
  { name: 'dialogues', expected: manifest.dialogues ?? [] },
];

let bytes = 0;
const toMeasure = [];
for (const { name, expected } of folders) {
  const dir = join(AUDIO, name);
  if (!existsSync(dir)) { problems.push(`${name} : dossier absent`); continue; }
  const files = readdirSync(dir).filter((f) => f.endsWith('.mp3'));
  const present = new Set(files.map((f) => f.slice(0, -4)));
  const wanted = new Set(expected);
  for (const h of wanted) if (!present.has(h)) problems.push(`${name} : ${h}.mp3 manquant`);
  for (const h of present) if (!wanted.has(h)) problems.push(`${name} : ${h}.mp3 ne sert plus`);
  for (const f of files) bytes += statSync(join(dir, f)).size;
  const step = Math.max(1, Math.ceil(files.length / SAMPLE));
  files.filter((_, i) => i % step === 0).forEach((f) => toMeasure.push(join(name, f)));
}

const probe = (file, filters) => new Promise((resolve) => {
  execFile('ffmpeg', ['-hide_banner', '-i', join(AUDIO, file), '-af', filters, '-f', 'null', '-'],
    (_err, _out, stderr) => resolve(stderr ?? ''));
});
const peakOf = (log) => Number(/max_volume:\s*(-?[\d.]+) dB/.exec(log)?.[1]);

const treble = [];
async function measure(file) {
  const [full, high] = await Promise.all([probe(file, 'volumedetect'), probe(file, 'highpass=f=8000,volumedetect')]);
  const peak = peakOf(full);
  const [, h, m, s] = /Duration: (\d+):(\d+):([\d.]+)/.exec(full) ?? [];
  const seconds = Number(h) * 3600 + Number(m) * 60 + Number(s);
  if (!Number.isFinite(peak)) { problems.push(`${file} : illisible`); return; }
  if (peak < SILENT_DB) problems.push(`${file} : inaudible (${peak} dB)`);
  if (peak > CLIP_DB) problems.push(`${file} : saturé (${peak} dB)`);
  if (seconds < MIN_SECONDS || seconds > MAX_SECONDS) problems.push(`${file} : durée suspecte (${seconds.toFixed(2)} s)`);
  const gap = peakOf(high) - peak;
  if (Number.isFinite(gap)) treble.push(gap);
}

const queue = [...toMeasure];
await Promise.all(Array.from({ length: Math.max(2, Math.floor(cpus().length / 2)) }, async () => {
  while (queue.length) await measure(queue.pop());
}));

// Un mot sans sifflante n'a presque rien au-dessus de 8 kHz : c'est la
// médiane qui dit si la voix est mate, pas un clip isolé.
const median = [...treble].sort((a, b) => a - b)[Math.floor(treble.length / 2)];
if (median < MIN_TREBLE_DB) problems.push(`voix mate : ${median.toFixed(0)} dB sous la crête au-dessus de 8 kHz`);

if (problems.length) {
  console.error(`✘ ${problems.length} problème(s)\n`);
  problems.slice(0, 20).forEach((p) => console.error(`  • ${p}`));
  if (problems.length > 20) console.error(`  … et ${problems.length - 20} autres`);
  process.exit(1);
}
console.log(`✔ ${manifest.clips.length} textes en ${manifest.voices.length} voix, ${(manifest.dialogues ?? []).length} dialogues, ${(bytes / 1048576).toFixed(0)} Mo`);
console.log(`  ${toMeasure.length} fichiers mesurés : ni silence, ni saturation, aigus à ${median?.toFixed(0)} dB sous la crête`);
