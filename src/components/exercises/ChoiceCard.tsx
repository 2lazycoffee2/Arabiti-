import { useEffect, useMemo } from 'react';
import { Check, X } from 'lucide-react';
import { MixedText, ArabicText } from '../ArabicText';
import SpeakButton from '../SpeakButton';
import { AudioStage } from './AudioStage';
import { shuffled } from '../../utils/shuffle';
import { isArabicOnly, isMarkOnly } from '../../utils/richText';
import type { FillExercise, ListenExercise, QcmExercise } from '../../types/lesson';
import type { CardProps } from './types';

/** Deux colonnes si toutes les réponses sont courtes, une liste sinon. */
const isCompact = (options: string[]) => options.every((o) => o.replace(/\p{M}/gu, '').length <= 13);

/** La phrase à trou, avec la réponse choisie posée dans le blanc. */
const Sentence = ({ sentence, value, state }: { sentence: string; value: string | null; state: string }) => {
  const [before, after = ''] = sentence.split('___');
  const arabic = isArabicOnly(sentence) && (!value || isArabicOnly(value));
  const gap = (
    <span className={`ex-gap ${value ? 'is-filled' : ''} ${state}`}>
      {value ? (arabic ? value : <MixedText size="1.5rem">{value}</MixedText>) : '\u00A0'}
    </span>
  );
  return arabic ? (
    <p className="ex-sentence arabic-text" dir="rtl" lang="ar">{before}{gap}{after}</p>
  ) : (
    <p className="ex-sentence"><MixedText size="1.5rem">{before}</MixedText>{gap}<MixedText size="1.5rem">{after}</MixedText></p>
  );
};

export const ChoiceCard = ({
  exercise, answer, onAnswer, revealed, seed, playLimit,
}: CardProps<QcmExercise | FillExercise | ListenExercise>) => {
  const options = useMemo(() => shuffled(exercise.options, seed), [exercise.options, seed]);
  const compact = isCompact(options);
  const right = answer === exercise.answer;

  // Au clavier : 1, 2, 3, 4 choisissent la réponse correspondante.
  useEffect(() => {
    if (revealed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const option = options[Number(e.key) - 1];
      if (option) onAnswer(option);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [options, onAnswer, revealed]);

  return (
    <>
      {exercise.type === 'listen' && (
        <AudioStage audio={exercise.audio} meaning={exercise.meaning} revealed={revealed} limit={playLimit} />
      )}

      {exercise.type === 'fill' && (
        <div className="ex-stage">
          {exercise.audio && <SpeakButton text={exercise.audio} withSlow size="lg" label="la phrase" />}
          <Sentence
            sentence={exercise.sentence}
            value={revealed ? exercise.answer : (answer as string | null)}
            state={revealed ? 'is-right' : ''}
          />
          {exercise.hint && <p className="ex-stage__hint"><MixedText>{exercise.hint}</MixedText></p>}
          {revealed && exercise.meaning && <p className="ex-stage__meaning">{exercise.meaning}</p>}
        </div>
      )}

      <div className={`ex-options ${compact ? `ex-options--compact ex-options--${options.length}` : ''}`} role="radiogroup">
        {options.map((option) => {
          const picked = option === answer;
          const state = !revealed ? (picked ? 'is-picked' : '')
            : option === exercise.answer ? (right ? 'is-right' : 'is-missed')
              : picked ? 'is-wrong' : 'is-idle';
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={picked}
              disabled={revealed}
              className={`ex-option ${state}`}
              onClick={() => onAnswer(option)}
            >
              <span className="ex-option__text" dir={isArabicOnly(option) ? 'rtl' : undefined}>
                {isArabicOnly(option) && !isMarkOnly(option)
                  ? <ArabicText size="1.45rem">{option}</ArabicText>
                  : <MixedText size="1.3em" markSize="md">{option}</MixedText>}
              </span>
              {revealed && option === exercise.answer && <Check size={18} className="ex-option__icon" aria-label="Bonne réponse" />}
              {revealed && picked && !right && <X size={18} className="ex-option__icon" aria-label="Votre réponse" />}
            </button>
          );
        })}
      </div>
    </>
  );
};
