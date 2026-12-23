import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { ExerciseCard } from './exercises/ExerciseCard';
import { Correction } from './exercises/Correction';
import { isChoice, isComplete, judge } from '../utils/judge';
import { LESSON_PASS_RATIO } from '../utils/progress';
import type { Answer, Exercise, Passage } from '../types/lesson';

/* ──────────────────────────────────────────────────────────────────────────
   Série d'exercices d'une leçon : une question à la fois, corrigée et
   expliquée aussitôt, puis reprise des seules erreurs à la fin.
────────────────────────────────────────────────────────────────────────── */

type Props = {
  exercises: Exercise[];
  texts?: Record<string, Passage>;
  /** Change à chaque nouvelle tentative : relance le mélange. */
  attemptKey: number;
  /** Prévenu à chaque réponse corrigée. */
  onAnswered?: (index: number, correct: boolean) => void;
  /** Reçoit le score et les exercices ratés. */
  onFinish: (score: number, wrong: Exercise[]) => void;
  /** Montre « Arrêter », quand la page n'offre pas d'autre sortie. */
  onQuit?: () => void;
};

export const ExerciseRunner = ({ exercises, texts, attemptKey, onAnswered, onFinish, onQuit }: Props) => {
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [wrong, setWrong] = useState<Exercise[]>([]);
  const nextButton = useRef<HTMLButtonElement>(null);
  const top = useRef<HTMLDivElement>(null);

  const exercise = exercises[step];
  const verdict = revealed ? judge(exercise, answer) : null;
  const last = step + 1 === exercises.length;

  const settle = useCallback((value: Answer | null) => {
    setAnswer(value);
    setRevealed(true);
    const { correct } = judge(exercise, value);
    if (!correct) setWrong((w) => [...w, exercise]);
    onAnswered?.(step, correct);
  }, [exercise, onAnswered, step]);

  /** Un choix vaut réponse ; une saisie attend d'être validée. */
  const onAnswer = useCallback((value: Answer | null) => {
    if (revealed) return;
    if (value !== null && isChoice(exercise)) settle(value);
    else setAnswer(value);
  }, [exercise, revealed, settle]);

  const next = () => {
    if (last) {
      onFinish(exercises.length - wrong.length, wrong);
      return;
    }
    setStep(step + 1);
    setAnswer(null);
    setRevealed(false);
    // Une correction peut avoir poussé la question suivante hors de l'écran.
    top.current?.scrollIntoView({ block: 'nearest' });
  };

  // La correction affichée, Entrée passe à la suite.
  useEffect(() => {
    if (revealed) nextButton.current?.focus({ preventScroll: true });
  }, [revealed]);

  return (
    <div className="ex-run" ref={top} data-session>
      <div className="ex-run__progress">
        <div
          className="ex-run__bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={exercises.length}
          aria-valuenow={step + (revealed ? 1 : 0)}
        >
          <i style={{ width: `${((step + (revealed ? 1 : 0)) / exercises.length) * 100}%` }} />
        </div>
        <span className="tabular">{step + 1} / {exercises.length}</span>
        {onQuit && <button type="button" className="ex-link" onClick={onQuit}>Arrêter</button>}
      </div>

      <ExerciseCard
        key={`${attemptKey}-${step}`}
        exercise={exercise}
        passage={exercise.text ? texts?.[exercise.text] : undefined}
        answer={answer}
        onAnswer={onAnswer}
        revealed={revealed}
        seed={step + 1 + attemptKey * 101}
        onSubmit={() => isComplete(exercise, answer) && !revealed && settle(answer)}
      />

      {verdict ? (
        <>
          <Correction verdict={verdict} explanation={exercise.explanation} />
          <button ref={nextButton} type="button" className="btn btn--primary btn--lg btn--block" onClick={next}>
            {last ? 'Voir mon résultat' : 'Question suivante'} <ArrowRight size={18} />
          </button>
        </>
      ) : !isChoice(exercise) && (
        <div className="ex-run__actions">
          <button type="button" className="btn btn--ghost" onClick={() => settle(answer)}>
            Je ne sais pas
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!isComplete(exercise, answer)}
            onClick={() => settle(answer)}
          >
            Valider
          </button>
        </div>
      )}
    </div>
  );
};

/* ─── Écran de résultat ────────────────────────────────────────────────── */

export const ExerciseResult = ({
  score, total, partial, onRetryAll, onRetryWrong, children,
}: {
  score: number;
  total: number;
  /** Reprise des erreurs : ne compte pas pour valider la leçon. */
  partial?: boolean;
  onRetryAll: () => void;
  onRetryWrong: (() => void) | null;
  children?: React.ReactNode;
}) => {
  const ratio = total ? score / total : 0;
  const passed = ratio >= LESSON_PASS_RATIO;
  const missing = Math.max(1, Math.ceil(total * LESSON_PASS_RATIO) - score);

  return (
    <div className="ex-result animate-fade-in">
      <p className="ex-result__score tabular">{score}<span> / {total}</span></p>
      <h2>
        {partial
          ? ratio === 1 ? 'Erreurs corrigées' : 'Encore quelques erreurs'
          : ratio === 1 ? 'Sans faute' : passed ? 'Leçon validée' : 'Pas encore validée'}
      </h2>
      <p className="muted">
        {partial
          ? 'Refaites la série complète quand vous vous sentez prêt\u00A0: c’est elle qui valide la leçon.'
          : passed
            ? 'Vous avez dépassé les 80\u202F% de bonnes réponses. Le vocabulaire de la leçon rejoint vos révisions.'
            : `Il faut 80\u202F% de bonnes réponses. Il en manque ${missing}.`}
      </p>
      <div className="ex-result__actions">
        {children}
        {onRetryWrong && (
          <button type="button" className={`btn btn--lg ${children && passed ? 'btn--soft' : 'btn--primary'}`} onClick={onRetryWrong}>
            <RotateCcw size={17} /> Refaire mes erreurs
          </button>
        )}
        <button type="button" className="btn btn--ghost btn--lg" onClick={onRetryAll}>
          Recommencer la série
        </button>
      </div>
    </div>
  );
};
