import { useMemo, useState } from 'react';
import { MixedText, ArabicText } from '../ArabicText';
import { isArabicOnly, isMarkOnly } from '../../utils/richText';
import { shuffled } from '../../utils/shuffle';
import type { MatchExercise } from '../../types/lesson';
import type { CardProps } from './types';

const Cell = ({ text }: { text: string }) =>
  isArabicOnly(text) && !isMarkOnly(text)
    ? <ArabicText size="1.35rem" block>{text}</ArabicText>
    : <MixedText size="1.3em" markSize="md">{text}</MixedText>;

/**
 * Deux colonnes à relier. On touche un élément de chaque côté, dans l'ordre
 * qu'on veut ; les deux prennent alors le même numéro.
 */
export const MatchCard = ({ exercise, answer, onAnswer, revealed, seed }: CardProps<MatchExercise>) => {
  const lefts = useMemo(() => exercise.pairs.map(([l]) => l), [exercise.pairs]);
  const rights = useMemo(() => shuffled(exercise.pairs.map(([, r]) => r), seed), [exercise.pairs, seed]);
  const truth = useMemo(() => Object.fromEntries(exercise.pairs), [exercise.pairs]);
  const [held, setHeld] = useState<{ side: 'left' | 'right'; value: string } | null>(null);

  const links = (answer ?? {}) as Record<string, string>;
  const rank = (left: string) => lefts.indexOf(left) + 1;
  const leftOf = (right: string) => Object.keys(links).find((l) => links[l] === right);

  const link = (left: string, right: string) => {
    const next = Object.fromEntries(Object.entries(links).filter(([l, r]) => l !== left && r !== right));
    onAnswer({ ...next, [left]: right });
    setHeld(null);
  };

  const touch = (side: 'left' | 'right', value: string) => {
    if (held && held.side !== side) {
      link(...(side === 'left' ? [value, held.value] : [held.value, value]) as [string, string]);
      return;
    }
    const linkedLeft = side === 'left' ? (links[value] ? value : undefined) : leftOf(value);
    if (linkedLeft) {
      // Un élément déjà relié se détache, et reste en main pour être relié ailleurs.
      const next = Object.fromEntries(Object.entries(links).filter(([l]) => l !== linkedLeft));
      onAnswer(Object.keys(next).length ? next : null);
    }
    setHeld(held?.value === value && held.side === side ? null : { side, value });
  };

  const tag = (left: string | undefined) => left && <span className="ex-pair__tag">{rank(left)}</span>;

  return (
    <div className="ex-match">
      <div className="ex-match__col">
        {lefts.map((left) => {
          const ok = links[left] === truth[left];
          return (
            <button
              key={left}
              type="button"
              disabled={revealed}
              className={`ex-pair ${held?.side === 'left' && held.value === left ? 'is-held' : ''} ${revealed ? (ok ? 'is-right' : 'is-wrong') : links[left] ? 'is-linked' : ''}`}
              onClick={() => touch('left', left)}
            >
              {tag(revealed || links[left] ? left : undefined)}
              <Cell text={left} />
            </button>
          );
        })}
      </div>
      <div className="ex-match__col">
        {rights.map((right) => {
          const owner = revealed ? lefts.find((l) => truth[l] === right) : leftOf(right);
          return (
            <button
              key={right}
              type="button"
              disabled={revealed}
              className={`ex-pair ${held?.side === 'right' && held.value === right ? 'is-held' : ''} ${owner && !revealed ? 'is-linked' : ''}`}
              onClick={() => touch('right', right)}
            >
              {tag(owner)}
              <Cell text={right} />
            </button>
          );
        })}
      </div>
    </div>
  );
};
