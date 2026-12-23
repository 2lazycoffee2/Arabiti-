/* ──────────────────────────────────────────────────────────────────────────
   Lecture audio de l'arabe.

   Trois niveaux, du meilleur au moins bon :
     1. un mp3 pré-synthétisé livré avec l'application (voix neuronale,
        identique pour tous, fonctionne hors ligne) ;
     2. à défaut, la synthèse du navigateur, si une voix arabe est installée ;
     3. sinon, rien — et on le dit, plutôt que de jouer un son incompréhensible.

   La synthèse du navigateur n'est qu'un filet de secours : sa qualité va de
   correcte (Android, iOS) à franchement mauvaise (la plupart des Linux).
────────────────────────────────────────────────────────────────────────── */

import manifest from '../data/audio-manifest.json';
import { plainAudio } from './dialogue';

export type VoiceId = string;

export type VoiceInfo = {
  id: VoiceId;
  label: string;
  accent: string;
  gender: string;
};

export const VOICES: VoiceInfo[] = manifest.voices;
export const DEFAULT_VOICE: VoiceId = VOICES[0]?.id ?? 'jamal';

const CLIPS = new Set<string>(manifest.clips);
/** Dialogues : deux voix dans un même fichier, indépendant de la voix choisie. */
const DIALOGUES = new Set<string>((manifest as { dialogues?: string[] }).dialogues ?? []);

/**
 * FNV-1a sur les points de code, en base 36.
 * Doit rester identique à `audio_hash` de `scripts/build_audio.py`.
 */
export function audioHash(text: string): string {
  let h = 0x811c9dc5;
  for (const ch of text.normalize('NFC')) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

// `import.meta.env` n'existe qu'au travers de Vite : le garde évite de faire
// planter tout test ou rendu exécuté hors du bundler.
const BASE = import.meta.env?.BASE_URL ?? '/';

const isKnownVoice = (voice: VoiceId) => VOICES.some((v) => v.id === voice);

/** URL du clip pour ce texte et cette voix, ou null s'il n'existe pas. */
export function audioUrl(text: string, voice: VoiceId = DEFAULT_VOICE): string | null {
  const key = audioHash((text ?? '').normalize('NFC').trim());
  if (DIALOGUES.has(key)) return `${BASE}audio/dialogues/${key}.mp3`;
  if (!CLIPS.has(key)) return null;
  const v = isKnownVoice(voice) ? voice : DEFAULT_VOICE;
  return `${BASE}audio/${v}/${key}.mp3`;
}

/** Un clip existe-t-il pour ce texte ? (indépendant de la voix choisie) */
export const hasAudio = (text: string) => {
  const key = audioHash((text ?? '').normalize('NFC').trim());
  return CLIPS.has(key) || DIALOGUES.has(key);
};

/* ─── Voix du navigateur (secours) ─────────────────────────────────────── */

let cachedVoice: SpeechSynthesisVoice | null | undefined;

/**
 * Cherche une voix arabe acceptable. Les voix « compact » d'Apple et eSpeak
 * sont écartées : ce sont elles qui donnent le rendu métallique.
 */
function browserVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice !== undefined) return cachedVoice;
  if (typeof speechSynthesis === 'undefined') return (cachedVoice = null);

  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ar'));
  if (!voices.length) {
    // La liste arrive parfois de façon asynchrone : ne pas mémoriser l'échec.
    cachedVoice = undefined;
    return null;
  }
  const poor = /compact|espeak|e-speak/i;
  cachedVoice = voices.find((v) => !poor.test(v.name)) ?? voices[0];
  return cachedVoice;
}

export const hasBrowserVoice = () => browserVoice() !== null;

/* ─── Lecture ──────────────────────────────────────────────────────────── */

/** `stopped` : interrompu avant d'avoir commencé. `failed` : le fichier existe,
 *  mais n'a pas pu être lu (réseau). `unavailable` : aucun son pour ce texte. */
export type PlayResult = 'file' | 'synth' | 'stopped' | 'failed' | 'unavailable';

let current: HTMLAudioElement | null = null;
/** Prévient le bouton dont le son est en cours qu'il vient de s'arrêter. */
let release: (() => void) | null = null;

/** Interrompt la lecture en cours, fichier comme synthèse. */
export function stopSpeech() {
  if (current) { current.pause(); current = null; }
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  // Sans cela, lancer un second mot laissait le premier bouton tourner.
  const done = release;
  release = null;
  done?.();
}

export type SpeakOptions = {
  /** Ralentit sans monter dans les aigus : utile pour détacher les syllabes. */
  slow?: boolean;
  voice?: VoiceId;
  onEnd?: () => void;
};

/**
 * Joue le texte. Renvoie ce qui a effectivement servi, pour que l'interface
 * puisse signaler l'absence de son au lieu de rester muette.
 */
export async function speak(text: string, options: SpeakOptions = {}): Promise<PlayResult> {
  const { slow = false, voice = DEFAULT_VOICE, onEnd } = options;
  stopSpeech();
  const finish = () => {
    if (release === finish) release = null;
    onEnd?.();
  };
  release = finish;

  const url = audioUrl(text, voice);
  if (url) {
    const audio = new Audio(url);
    audio.preload = 'auto';
    if (slow) {
      audio.playbackRate = 0.7;
      // Sans cela, ralentir fait descendre la voix d'une octave.
      (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
    }
    current = audio;
    audio.addEventListener('ended', () => {
      if (current !== audio) return;
      current = null;
      finish();
    }, { once: true });
    try {
      await audio.play();
      return 'file';
    } catch {
      // Un autre clip a pris la place de celui-ci : `play()` est rejeté, mais
      // il n'y a rien à rattraper. Sans ce test, la synthèse du navigateur
      // relisait l'ancien texte par-dessus le nouveau.
      if (current !== audio) return 'stopped';
      // Lecture refusée (autoplay) ou fichier absent : on tente la synthèse.
      current = null;
    }
  }

  const fallback = browserVoice();
  if (fallback && typeof SpeechSynthesisUtterance !== 'undefined') {
    const utter = new SpeechSynthesisUtterance(plainAudio(text));
    utter.voice = fallback;
    utter.lang = fallback.lang;
    utter.rate = slow ? 0.6 : 0.88;
    utter.addEventListener('end', finish, { once: true });
    speechSynthesis.speak(utter);
    return 'synth';
  }

  finish();
  return url ? 'failed' : 'unavailable';
}

/** Précharge un clip, pour que le premier appui soit immédiat. */
export function preload(text: string, voice: VoiceId = DEFAULT_VOICE) {
  const url = audioUrl(text, voice);
  if (!url) return;
  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = url;
}
