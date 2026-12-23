import { ArabicText, MixedText } from '../ArabicText';
import ArabicKeyboard from '../ArabicKeyboard';
import { AudioStage } from './AudioStage';
import { judge } from '../../utils/judge';
import type { DictationExercise, TransformExercise, WriteExercise } from '../../types/lesson';
import type { CardProps } from './types';

/** Les trois exercices où l'on écrit : traduire, transformer, prendre en dictée. */
export const WritingCard = ({
  exercise, answer, onAnswer, revealed, onSubmit, playLimit,
}: CardProps<WriteExercise | TransformExercise | DictationExercise>) => {
  const draft = typeof answer === 'string' ? answer : '';
  const verdict = revealed ? judge(exercise, answer) : null;

  return (
    <>
      {exercise.type === 'write' && (
        <p className="ex-prompt"><MixedText>{exercise.prompt}</MixedText></p>
      )}

      {exercise.type === 'transform' && (
        <div className="ex-stage">
          <span className="ex-stage__label">{exercise.instruction}</span>
          <ArabicText size="1.9rem" block>{exercise.source}</ArabicText>
          {exercise.meaning && <p className="ex-stage__hint"><MixedText>{exercise.meaning}</MixedText></p>}
        </div>
      )}

      {exercise.type === 'dictation' && (
        <AudioStage audio={exercise.audio} meaning={exercise.meaning} revealed={revealed} limit={playLimit} />
      )}

      {revealed ? (
        <>
          <div className={`ex-line ex-line--word ${verdict!.correct ? 'is-right' : 'is-wrong'}`} dir="rtl">
            {draft.trim()
              ? <span className="arabic-text ex-line__word">{draft}</span>
              : <span className="ex-line__empty" dir="ltr">Sans réponse</span>}
          </div>
          {/* La forme vocalisée est utile même quand la réponse est bonne :
              on écrit le plus souvent sans voyelles. */}
          {exercise.type !== 'dictation' && draft !== exercise.answer && (
            <div className="ex-expected">
              <span className="ex-expected__label">
                {verdict!.correct ? 'Avec ses voyelles' : 'La réponse attendue'}
              </span>
              <ArabicText size="1.7rem" forceRoman>{exercise.answer}</ArabicText>
            </div>
          )}
        </>
      ) : (
        <ArabicKeyboard
          value={draft}
          onChange={(next) => onAnswer(next || null)}
          onSubmit={onSubmit}
          tall={exercise.answer.split(' ').length > 3}
          placeholder={exercise.type === 'dictation' ? 'Écrivez ce que vous entendez' : 'Votre réponse en arabe'}
        />
      )}
    </>
  );
};
