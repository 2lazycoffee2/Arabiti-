import { useEffect } from 'react';
import { useAppContext } from '../../context/AppContext';
import { MixedText, ArabicText } from '../ArabicText';
import SpeakButton from '../SpeakButton';
import { splitTurns } from '../../utils/dialogue';
import { preload } from '../../utils/speech';
import type { PlayLimit } from './types';

/** Le lecteur d'un exercice d'écoute, et sa transcription une fois répondu. */
export const AudioStage = ({
  audio, meaning, revealed, limit,
}: {
  audio: string;
  meaning?: string;
  revealed: boolean;
  limit?: PlayLimit;
}) => {
  const { voiceId } = useAppContext();
  const turns = splitTurns(audio);
  // Le son est prêt avant le premier appui : l'exercice commence par lui.
  useEffect(() => preload(audio, voiceId), [audio, voiceId]);
  const left = limit ? limit.max - limit.used : null;

  return (
    <div className="ex-stage">
      <SpeakButton
        text={audio}
        withSlow={!limit}
        size="lg"
        label={turns.length > 1 ? 'le dialogue' : 'la phrase'}
        disabled={left === 0 && !revealed}
        onPlay={limit?.onPlay}
      />
      {!revealed && (
        <p className="ex-stage__hint">
          {left === null
            ? turns.length > 1 ? 'Deux voix. Réécoutez autant que nécessaire.' : 'Réécoutez autant que nécessaire.'
            : left === 0 ? 'Plus d’écoute disponible.'
              : `Encore ${left} écoute${left > 1 ? 's' : ''}.`}
        </p>
      )}
      {revealed && (
        <div className="ex-stage__reveal">
          {turns.map((turn, i) => (
            <p key={i} className="ex-turn" dir="rtl">
              {turns.length > 1 && <span className="ex-turn__dash" aria-hidden="true">—</span>}
              <ArabicText size="1.45rem">{turn.text}</ArabicText>
            </p>
          ))}
          {meaning && <p className="ex-stage__meaning"><MixedText>{meaning}</MixedText></p>}
        </div>
      )}
    </div>
  );
};
