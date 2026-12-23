/* Un dialogue s'écrit d'un seul tenant, chaque réplique ouverte par la voix
   qui la dit : `{أ}` pour l'homme, `{ب}` pour la femme. */

export type Speaker = 'homme' | 'femme';
export type Turn = { speaker: Speaker | null; text: string };

const MARKER = /\{([أب])\}/;

export const isDialogue = (audio: string) => MARKER.test(audio);

export function splitTurns(audio: string): Turn[] {
  const parts = audio.split(MARKER);
  if (parts.length === 1) return [{ speaker: null, text: audio.trim() }];
  const turns: Turn[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    turns.push({ speaker: parts[i] === 'أ' ? 'homme' : 'femme', text: parts[i + 1].trim() });
  }
  return turns;
}

/** Le texte seul, sans les repères de voix. */
export const plainAudio = (audio: string) => splitTurns(audio).map((t) => t.text).join(' ');
