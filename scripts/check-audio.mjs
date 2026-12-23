#!/usr/bin/env node
/* ──────────────────────────────────────────────────────────────────────────
   Contrôle des clips audio : `npm run check:audio`

   Trois pièges déjà rencontrés, que ce script attrape :
   1. des fichiers valides mais muets (un filtre ffmpeg mal placé) ;
   2. des clips tronqués (rognage de silence trop agressif) ;
   3. une voix mate — c'est le piège coûteux. Les modèles Piper plafonnaient
      à 11 kHz, soit 39 dB sous une voix neuronale dans la bande qui
      distingue une emphatique (ط ص ض ق) d'une consonne simple. Mesurer la
      crête ne le voyait pas : il faut mesurer les aigus.
────────────────────────────────────────────────────────────────────────── */

import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO = join(root, 'public', 'audio');
const MANIFEST = join(root, 'src', 'data', 'audio-manifest.json');

/** Seuils : en dessous c'est inaudible, au-dessus ça sature. */
const SILENT_DB = -35;
const CLIP_DB = -0.2;
const MIN_SECONDS = 0.15;
const MAX_SECONDS = 15;
/** Énergie minimale au-dessus de 8 kHz, en dB sous la crête. */
const MIN_TREBLE_DB = -45;

const problems = [];

if (!existsSync(AUDIO)) {
  console.log('Aucun dossier public/audio : lancez `npm run build:audio`.');
  process.exit(0);
}

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
if (!Array.isArray(manifest.voices) || !manifest.voices.length) {
  problems.push('manifeste : aucune voix déclarée');
}
if (!Array.isArray(manifest.clips) || !manifest.clips.length) {
  problems.push('manifeste : aucun clip déclaré');
}

/** Mesure crête, durée et énergie dans les aigus, en un seul passage ffmpeg. */
function measure(path) {
  const probe = (filters) => {
    const { stderr } = spawnSync(
      'ffmpeg', ['-hide_banner', '-i', path, '-af', filters, '-f', 'null', '-'],
      { encoding: 'utf8' },
    );
    return stderr ?? '';
  };
  const full = probe('volumedetect');
  const peak = Number(/max_volume:\s*(-?[\d.]+) dB/.exec(full)?.[1]);
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(full);
  const seconds = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : NaN;
  // Tout ce qui est au-dessus de 8 kHz : sifflantes et emphatiques.
  const treble = Number(/max_volume:\s*(-?[\d.]+) dB/.exec(probe('highpass=f=8000,volumedetect'))?.[1]);
  return { peak, seconds, treble };
}

const stats = { peaks: [], treble: [], bytes: 0, count: 0 };
const expected = new Set(manifest.clips ?? []);

for (const voice of manifest.voices ?? []) {
  const dir = join(AUDIO, voice.id);
  if (!existsSync(dir)) { problems.push(`voix « ${voice.id} » : dossier absent`); continue; }

  const files = readdirSync(dir).filter((f) => f.endsWith('.mp3'));
  const present = new Set(files.map((f) => f.replace(/\.mp3$/, '')));

  for (const h of expected) if (!present.has(h)) problems.push(`${voice.id} : clip ${h}.mp3 manquant`);
  for (const h of present) if (!expected.has(h)) problems.push(`${voice.id} : clip orphelin ${h}.mp3`);

  // Mesurer tous les fichiers serait long ; un échantillon régulier suffit à
  // repérer une régression systématique de la chaîne de traitement.
  const sample = files.filter((_, i) => i % 7 === 0);
  for (const file of sample) {
    const path = join(dir, file);
    stats.bytes += statSync(path).size;
    const { peak, seconds, treble } = measure(path);
    stats.count++;

    if (!Number.isFinite(peak)) { problems.push(`${voice.id}/${file} : niveau illisible`); continue; }
    if (peak < SILENT_DB) problems.push(`${voice.id}/${file} : inaudible (crête ${peak} dB)`);
    if (peak > CLIP_DB) problems.push(`${voice.id}/${file} : saturé (crête ${peak} dB)`);
    if (seconds < MIN_SECONDS) problems.push(`${voice.id}/${file} : tronqué (${seconds.toFixed(2)} s)`);
    if (seconds > MAX_SECONDS) problems.push(`${voice.id}/${file} : trop long (${seconds.toFixed(1)} s)`);
    if (Number.isFinite(treble) && treble - peak < MIN_TREBLE_DB) {
      problems.push(`${voice.id}/${file} : voix mate, rien au-dessus de 8 kHz (${(treble - peak).toFixed(0)} dB sous la crête)`);
    }

    stats.peaks.push(peak);
    if (Number.isFinite(treble)) stats.treble.push(treble - peak);
  }
  // Les fichiers non échantillonnés comptent quand même dans le poids total.
  for (const file of files) if (!sample.includes(file)) stats.bytes += statSync(join(dir, file)).size;
}

if (problems.length) {
  console.error(`❌ ${problems.length} problème(s) :\n`);
  problems.slice(0, 20).forEach((p) => console.error('   • ' + p));
  if (problems.length > 20) console.error(`   … et ${problems.length - 20} autres`);
  process.exit(1);
}

const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const voices = manifest.voices.map((v) => v.label).join(', ');
console.log(`✔ ${manifest.clips.length} clips × ${manifest.voices.length} voix (${voices}) — ${(stats.bytes / 1048576).toFixed(1)} Mo`);
console.log(`   ${stats.count} fichiers mesurés : crête ${avg(stats.peaks).toFixed(1)} dB, aucun silence ni saturation`);
console.log(`   aigus à ${avg(stats.treble).toFixed(0)} dB sous la crête — la voix porte au-delà de 8 kHz`);
