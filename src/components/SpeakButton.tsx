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
  /** Plus d'écoute disponible (examens). */
  disabled?: boolean;
  /** Appelé à chaque lecture lancée (examens). */
  onPlay?: () => void;
};

export const SpeakButton = ({ text, withSlow, size = 'md', label, voice, disabled, onPlay }: Props) => {
  const { voiceId } = useAppContext();
  const [playing, setPlaying] = useState<'normal' | 'slow' | null>(null);
  const [silent, setSilent] = useState(false);
  /** Dernière lecture en échec : on peut réessayer. */
  const [failed, setFailed] = useState(false);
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

  const icon = size === 'sm' ? 15 : size === 'lg' ? 23 : 18;

  const play = async (slow: boolean) => {
    // Un second appui pendant la lecture l'interrompt.
    if (playing === (slow ? 'slow' : 'normal')) { stopSpeech(); return; }
    // Avant de changer d'état : l'arrêt du son précédent remet le sien à zéro.
    stopSpeech();
    setPlaying(slow ? 'slow' : 'normal');
    setFailed(false);
    const result = await speak(text, {
      slow,
      voice: voice ?? voiceId,
      onEnd: () => { if (mounted.current) setPlaying(null); },
    });
    if (!mounted.current) return;
    if (result === 'stopped') return;
    if (result === 'unavailable') setSilent(true);
    if (result === 'failed') setFailed(true);
    if (result === 'unavailable' || result === 'failed') return;
    // Une écoute ne se décompte que si le son est bien parti.
    onPlay?.();
    // Garde-fou : si « ended » ne vient jamais — onglet masqué, décodage en
    // échec — le bouton ne doit pas rester bloqué sur l'icône d'attente.
    window.clearTimeout(guard.current);
    guard.current = window.setTimeout(() => {
      if (mounted.current) setPlaying(null);
    }, 60_000);
  };

  const btn = (slow: boolean) => {
    const active = playing === (slow ? 'slow' : 'normal');
    return (
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); void play(slow); }}
        disabled={silent || disabled}
        className={`speak speak--${size} ${active ? 'is-playing' : ''}`}
        aria-label={
          silent ? 'Audio indisponible'
            : slow ? `Écouter lentement${label ? ' : ' + label : ''}`
              : `Écouter${label ? ' : ' + label : ''}`
        }
        title={
          silent ? 'Aucune voix arabe disponible'
            : failed ? 'Le son n’a pas pu se charger. Réessayez.'
              : slow ? 'Écouter lentement' : 'Écouter'
        }
      >
        {silent || failed ? <VolumeX size={icon} />
          : active ? <Loader2 size={icon} className="spin" />
            : slow ? <Turtle size={icon} /> : <Volume2 size={icon} />}
      </button>
    );
  };

  return (
    <span className="speak-group">
      {btn(false)}
      {withSlow && btn(true)}
    </span>
  );
};

export default SpeakButton;
