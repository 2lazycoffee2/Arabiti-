import { useMemo } from 'react';
import { Undo2 } from 'lucide-react';
import { ArabicText, MixedText } from '../ArabicText';
import { AudioStage } from './AudioStage';
import { splitLetters } from '../../utils/arabicCompare';
import { judge } from '../../utils/judge';
import { shuffled } from '../../utils/shuffle';
import type { BuildExercise, OrderExercise } from '../../types/lesson';
import type { CardProps } from './types';

/* Remise en ordre des mots d'une phrase, ou des lettres d'un mot : dans les
   deux cas on pose des jetons un à un, de droite à gauche. */

/** Repère les jetons déjà posés, en tenant compte des doublons. */
function usedFlags(pool: string[], placed: string[]): boolean[] {
  const left = new Map<string, number>();
  placed.forEach((t) => left.set(t, (left.get(t) ?? 0) + 1));
  return pool.map((t) => {
    const n = left.get(t) ?? 0;
    if (n > 0) left.set(t, n - 1);
    return n > 0;
  });
}

export const AssembleCard = ({
  exercise, answer, onAnswer, revealed, seed, playLimit,
}: CardProps<OrderExercise | BuildExercise>) => {
  const letters = exercise.type === 'build';
  const pool = useMemo(() => {
    const items = exercise.type === 'build'
      ? splitLetters(exercise.word).map((l) => l.full)
      : exercise.tokens;
    return shuffled(items, seed);
  }, [exercise, seed]);

  const placed = Array.isArray(answer) ? answer : [];
  const used = usedFlags(pool, placed);
  const right = revealed && judge(exercise, answer).correct;
  const expected = exercise.type === 'build' ? exercise.word : exercise.answer.join(' ');
  const set = (next: string[]) => onAnswer(next.length ? next : null);

  return (
    <>
      {exercise.type === 'build' && (
        <p className="ex-prompt">
          <MixedText>{exercise.meaning}</MixedText>
          <span className="ex-prompt__note">{pool.length} lettres, de droite à gauche</span>
        </p>
      )}

      {exercise.type === 'order' && exercise.audio && (
        <AudioStage audio={exercise.audio} meaning={exercise.meaning} revealed={revealed} limit={playLimit} />
      )}

      <div
        className={`ex-line ${letters ? 'ex-line--word' : ''} ${revealed ? (right ? 'is-right' : 'is-wrong') : placed.length ? 'is-filled' : ''}`}
        dir="rtl"
      >
        {placed.length === 0 && (
          <span className="ex-line__empty" dir="ltr">
            {revealed ? 'Sans réponse' : letters ? 'Touchez les lettres dans l’ordre' : 'Touchez les mots dans l’ordre'}
          </span>
        )}
        {letters
          ? placed.length > 0 && <span className="arabic-text ex-line__word">{placed.join('')}</span>
          : placed.map((token, i) => (
            <button
              key={`${token}-${i}`}
              type="button"
              className="ex-token is-placed"
              disabled={revealed}
              onClick={() => set(placed.filter((_, k) => k !== i))}
              aria-label={`Retirer ${token}`}
            >
              <ArabicText size="1.35rem" noRoman>{token}</ArabicText>
            </button>
          ))}
      </div>

      {revealed ? (
        // Une phrase écoutée est déjà transcrite au-dessus.
        !right && !(exercise.type === 'order' && exercise.audio) && (
          <div className="ex-expected">
            <span className="ex-expected__label">{letters ? 'Le mot s’écrit' : 'La phrase attendue'}</span>
            <ArabicText size="1.6rem">{expected}</ArabicText>
          </div>
        )
      ) : (
        <>
          <div className="ex-pool" dir="rtl">
            {pool.map((token, i) => (
              <button
                key={i}
                type="button"
                className={`ex-token ${letters ? 'ex-token--letter' : ''} ${used[i] ? 'is-used' : ''}`}
                disabled={used[i]}
                onClick={() => set([...placed, token])}
              >
                <ArabicText size={letters ? '1.6rem' : '1.35rem'} noRoman>
                  {letters ? token.replace(/\p{M}/gu, '') : token}
                </ArabicText>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm ex-undo"
            onClick={() => set(placed.slice(0, -1))}
            disabled={!placed.length}
          >
            <Undo2 size={15} /> Annuler le dernier
          </button>
        </>
      )}
    </>
  );
};
