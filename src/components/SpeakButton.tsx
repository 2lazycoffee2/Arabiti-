import { useEffect, useRef, useState } from 'react';
import { Volume2, Turtle, VolumeX, Loader2 } from 'lucide-react';
import { speak, hasAudio, hasBrowserVoice, stopSpeech } from '../utils/speech';
import { useAppContext } from '../context/AppContext';
import type { VoiceId } from '../utils/speech';

/* ──────────────────────────────────────────────────────────────────────────
   Bouton d'écoute.

   Il n'apparaît que si un son existe réellement : un bouton qui ne produit
   rien est pire que pas de bouton. Le second bouton rejoue au ralenti, ce qui
   est la façon normale de faire entendre une consonne emphatique.
────────────────────────────────────────────────────────────────────────── */

type Props = {
  text: string;
  /** Propose aussi une écoute ralentie. */
  withSlow?: boolean;
  size?: 'sm' | 'md' | 'lg';
  /** Libellé lu par les lecteurs d'écran. */
  label?: string;
  /** Force une voix, au lieu de celle choisie par l'utilisateur (aperçus). */
  voice?: VoiceId;
};

export const SpeakButton = ({ text, withSlow, size = 'md', label, voice }: Props) => {
  const { voiceId } = useAppContext();
  const [playing, setPlaying] = useState<'normal' | 'slow' | null>(null);
  const [silent, setSilent] = useState(false);
  const mounted = useRef(true);
  const guard = useRef<number | undefined>(undefined);

  // `mounted` doit repasser à vrai à chaque montage. React exécute le
  // nettoyage d'un effet juste après le premier montage en StrictMode : sans
  // cette ligne, le drapeau restait faux pour toujours, `onEnd` n'effaçait
  // jamais l'état « en lecture » et l'icône tournait sans fin.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.clearTimeout(guard.current);
      stopSpeech();
    };
  }, []);

  // Rien à jouer et aucune voix système : on n'affiche pas de bouton mort.
  if (!hasAudio(text) && !hasBrowserVoice()) return null;

  const px = size === 'sm' ? 30 : size === 'lg' ? 46 : 38;
  const icon = size === 'sm' ? 15 : size === 'lg' ? 22 : 18;

  const play = async (slow: boolean) => {
    setPlaying(slow ? 'slow' : 'normal');
    const result = await speak(text, {
      slow,
      voice: voice ?? voiceId,
      onEnd: () => { if (mounted.current) setPlaying(null); },
    });
    if (!mounted.current) return;
    if (result === 'unavailable') { setSilent(true); setPlaying(null); }
    // Garde-fou : si « ended » ne vient jamais — onglet masqué, décodage en
    // échec — le bouton ne doit pas rester bloqué sur l'icône d'attente.
    window.clearTimeout(guard.current);
    guard.current = window.setTimeout(() => {
      if (mounted.current) setPlaying(null);
    }, 12000);
  };

  const btn = (slow: boolean) => {
    const active = playing === (slow ? 'slow' : 'normal');
    return (
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); void play(slow); }}
        disabled={silent}
        aria-label={
          silent ? 'Audio indisponible'
            : slow ? `Écouter lentement${label ? ' : ' + label : ''}`
              : `Écouter${label ? ' : ' + label : ''}`
        }
        title={silent ? 'Aucune voix arabe disponible' : slow ? 'Écouter lentement' : 'Écouter'}
        style={{
          width: px, height: px, flexShrink: 0,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          borderRadius: '50%',
          border: `1px solid ${active ? 'var(--pk-primary)' : 'var(--pk-border)'}`,
          background: active ? 'var(--pk-primary)' : 'var(--pk-surface-solid)',
          color: active ? '#fff' : silent ? 'var(--pk-text-secondary)' : 'var(--pk-primary)',
          opacity: silent ? 0.4 : 1,
          cursor: silent ? 'not-allowed' : 'pointer',
          transition: 'all var(--t-fast)',
        }}
      >
        {silent ? <VolumeX size={icon} />
          : active ? <Loader2 size={icon} className="spin" />
            : slow ? <Turtle size={icon} /> : <Volume2 size={icon} />}
      </button>
    );
  };

  return (
    <span style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
      {btn(false)}
      {withSlow && btn(true)}
    </span>
  );
};

export default SpeakButton;
