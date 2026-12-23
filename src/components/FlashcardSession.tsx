import { useCallback, useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { ArabicText } from './ArabicText';
import SpeakButton from './SpeakButton';
import { srsKey } from '../utils/progress';
import type { Word } from '../types/word';

/* ──────────────────────────────────────────────────────────────────────────
   Séance de cartes.

   Un mot jamais vu est d'abord montré avec son sens : demander de le
   retrouver n'aurait aucun intérêt. Il revient un peu plus loin, cette fois
   caché. Un mot raté repasse en fin de séance.
────────────────────────────────────────────────────────────────────────── */

type Step = { word: Word; mode: 'learn' | 'recall' | 'retry' };

/** Les nouveautés par paquets de cinq : on les découvre, puis on les retrouve. */
function plan(words: Word[], isNew: (w: Word) => boolean): Step[] {
  const steps: Step[] = words.filter((w) => !isNew(w)).map((word) => ({ word, mode: 'recall' }));
  const fresh = words.filter(isNew);
  for (let i = 0; i < fresh.length; i += 5) {
    const group = fresh.slice(i, i + 5);
    steps.push(...group.map((word): Step => ({ word, mode: 'learn' })));
    steps.push(...group.map((word): Step => ({ word, mode: 'recall' })));
  }
  return steps;
}

type Props = {
  words: Word[];
  /** Montre le français d'abord. */
  reverse: boolean;
  onClose: () => void;
  /** Enchaîner sur de nouveaux mots, s'il en reste. */
  onAgain?: () => void;
};

export const FlashcardSession = ({ words, reverse, onClose, onAgain }: Props) => {
  const { progress, review } = useAppContext();
  const [steps, setSteps] = useState<Step[]>(() => plan(words, (w) => !progress.srs[srsKey('vocab', w.id)]));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [missed, setMissed] = useState(0);

  const step = steps[index];
  const shown = step?.mode === 'learn' || flipped;

  const advance = useCallback(() => { setIndex((i) => i + 1); setFlipped(false); }, []);

  const grade = useCallback((known: boolean) => {
    if (!step) return;
    // Seul le premier rappel compte : retrouver un mot vu il y a une minute
    // ne prouve rien.
    if (step.mode === 'recall') {
      review('vocab', step.word.id, known);
      if (!known) setMissed((n) => n + 1);
    }
    if (!known) setSteps((s) => [...s, { word: step.word, mode: 'retry' }]);
    advance();
  }, [step, review, advance]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!step || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (step.mode === 'learn') advance();
        else if (!flipped) setFlipped(true);
      } else if (flipped && e.key === '1') grade(false);
      else if (flipped && e.key === '2') grade(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, flipped, advance, grade]);

  if (!step) {
    const total = words.length;
    return (
      <section className="panel flash-end">
        <h2>Séance terminée</h2>
        <p>
          {total} mot{total > 1 ? 's' : ''} travaillé{total > 1 ? 's' : ''}
          {missed ? `, dont ${missed} à consolider\u00A0: ${missed > 1 ? 'ils reviendront' : 'il reviendra'} demain.` : ', sans une hésitation.'}
        </p>
        <div className="row">
          {onAgain && <button type="button" className="btn btn--primary" onClick={onAgain}>Dix nouveaux mots</button>}
          <button type="button" className="btn btn--ghost" onClick={onClose}>Terminer</button>
        </div>
      </section>
    );
  }

  const { word } = step;
  const arabicSide = (
    <div className="flash__ar">
      <ArabicText size="clamp(2.4rem, 11vw, 3.4rem)" block>{word.arabic}</ArabicText>
      <SpeakButton text={word.arabic} withSlow label={word.translation} />
    </div>
  );
  const details = word.plural ?? word.present ?? word.feminine;

  return (
    <div className="flash" data-session>
      <div className="ex-run__progress">
        <div className="ex-run__bar"><i style={{ width: `${(index / steps.length) * 100}%` }} /></div>
        <button type="button" className="ex-link" onClick={onClose}>Arrêter</button>
      </div>

      <div className="flash__card" aria-live="polite">
        <p className="flash__mode">
          {step.mode === 'learn' ? 'Nouveau mot' : step.mode === 'retry' ? 'Encore une fois' : reverse ? 'Comment dit-on\u202F?' : 'Que veut dire ce mot\u202F?'}
        </p>
        {reverse && !shown ? <p className="flash__fr">{word.translation}</p> : arabicSide}
        {shown && (
          <>
            <p className="flash__fr">{word.translation}</p>
            {details && (
              <p className="flash__more">
                <small>{word.plural ? 'pluriel' : word.present ? 'présent' : 'féminin'}</small>
                <ArabicText size="1.35rem">{details}</ArabicText>
              </p>
            )}
          </>
        )}
      </div>

      {step.mode === 'learn' ? (
        <button type="button" className="btn btn--primary btn--lg btn--block" onClick={advance}>J’ai retenu</button>
      ) : !shown ? (
        <button type="button" className="btn btn--primary btn--lg btn--block" onClick={() => setFlipped(true)}>Voir la réponse</button>
      ) : (
        <div className="flash__grades">
          <button type="button" className="btn btn--lg flash__no" onClick={() => grade(false)}><X size={18} /> À revoir</button>
          <button type="button" className="btn btn--lg flash__yes" onClick={() => grade(true)}><Check size={18} /> Je savais</button>
        </div>
      )}
    </div>
  );
};
