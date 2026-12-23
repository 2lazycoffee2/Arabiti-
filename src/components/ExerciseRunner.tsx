import { useMemo, useState } from 'react';
import { ArrowRight, Check, CheckCircle, Lightbulb, PenLine, RotateCcw, Undo2, XCircle } from 'lucide-react';
import type {
  Exercise, MatchExercise, OrderExercise, BuildExercise, WriteExercise,
  ListenExercise, TransformExercise,
} from '../types/lesson';
import { exerciseType } from '../types/lesson';
import { MixedText, ArabicText } from './ArabicText';
import { withDiacritics } from './withDiacritics';
import SpeakButton from './SpeakButton';
import ArabicKeyboard from './ArabicKeyboard';
import { compareArabic, splitLetters } from '../utils/arabicCompare';

/* ──────────────────────────────────────────────────────────────────────────
   Moteur d'exercices.

   L'ancien système affichait les ~10 questions dans un seul formulaire, ne
   donnait aucune correction, et n'accordait la leçon qu'à 100 % de bonnes
   réponses. Ici : une question à la fois, correction immédiate avec
   explication, et reprise ciblée des seules erreurs à la fin.
────────────────────────────────────────────────────────────────────────── */

const PASS_RATIO = 0.8;

/** Mélange sans modifier le tableau source. */
function shuffled<T>(items: T[], seed: number): T[] {
  const out = [...items];
  // Générateur déterministe : les options ne sautent pas à chaque rendu.
  let state = seed * 9301 + 49297;
  const rand = () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type ExerciseOutcome = {
  index: number;
  correct: boolean;
  given: string;
};

type Props = {
  exercises: Exercise[];
  /** Rejoué quand l'étudiant recommence : relance le mélange. */
  attemptKey: number;
  onFinish: (score: number, total: number, outcomes: ExerciseOutcome[]) => void;
};

/* ─── Cartes par type d'exercice ───────────────────────────────────────── */

const optionStyle = (state: 'idle' | 'right' | 'wrong' | 'missed'): React.CSSProperties => ({
  display: 'block',
  width: '100%',
  textAlign: 'left',
  padding: '1rem 1.2rem',
  borderRadius: '12px',
  fontSize: '1.05rem',
  lineHeight: 1.5,
  transition: 'all 0.15s ease',
  color: 'var(--pk-text-primary)',
  border:
    state === 'right' ? '2px solid #10b981'
      : state === 'wrong' ? '2px solid #ef4444'
        : state === 'missed' ? '2px dashed #10b981'
          : '1px solid var(--pk-border)',
  background:
    state === 'right' ? 'rgba(16,185,129,0.12)'
      : state === 'wrong' ? 'rgba(239,68,68,0.12)'
        : 'var(--pk-surface-solid)',
  cursor: state === 'idle' ? 'pointer' : 'default',
});

/** QCM et phrase à trou partagent le même rendu de réponses. */
const ChoiceCard = ({
  options, answer, given, onPick, sentence, hint,
}: {
  options: string[];
  answer: string;
  given: string | null;
  onPick: (value: string) => void;
  sentence?: string;
  hint?: string;
}) => (
  <>
    {sentence && (
      <div
        style={{
          background: 'var(--pk-surface-solid)',
          border: '1px solid var(--pk-border)',
          borderRadius: '12px',
          padding: '1.2rem',
          marginBottom: '1.2rem',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: '1.3rem' }}><MixedText size="1.9rem">{sentence}</MixedText></div>
        {hint && (
          <div style={{ color: 'var(--pk-text-secondary)', fontSize: '0.9rem', marginTop: '0.6rem' }}>
            {hint}
          </div>
        )}
      </div>
    )}
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
      {options.map((opt) => {
        const state = given === null
          ? 'idle'
          : opt === answer
            ? (given === answer ? 'right' : 'missed')
            : opt === given ? 'wrong' : 'idle';
        return (
          <button
            key={opt}
            disabled={given !== null}
            onClick={() => onPick(opt)}
            style={optionStyle(state as 'idle' | 'right' | 'wrong' | 'missed')}
          >
            {/* Un signe seul porté par une tatwīl donne un trait d'un pixel
                à côté d'un souligné : les quatre réponses d'une question sur
                les ḥarakāt devenaient impossibles à distinguer. Avec le
                cercle porteur, chacune se lit. */}
            {withDiacritics(opt, 'md') ?? <MixedText size="1.6rem">{opt}</MixedText>}
          </button>
        );
      })}
    </div>
  </>
);

const OrderCard = ({
  exercise, given, onSubmit, seed,
}: {
  exercise: OrderExercise;
  given: string | null;
  onSubmit: (value: string) => void;
  seed: number;
}) => {
  const [picked, setPicked] = useState<string[]>([]);
  const pool = useMemo(() => shuffled(exercise.tokens, seed), [exercise.tokens, seed]);
  const remaining = useMemo(() => {
    const counts = new Map<string, number>();
    picked.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1));
    return pool.filter((t) => {
      const left = counts.get(t) ?? 0;
      if (left > 0) { counts.set(t, left - 1); return false; }
      return true;
    });
  }, [pool, picked]);

  const locked = given !== null;
  const expected = exercise.answer.join(' ');

  return (
    <>
      {exercise.hint && (
        <p style={{ color: 'var(--pk-text-secondary)', marginBottom: '1rem', fontSize: '0.95rem' }}>
          {exercise.hint}
        </p>
      )}

      {/* Zone de construction — l'arabe se lit de droite à gauche */}
      <div
        style={{
          direction: 'rtl',
          minHeight: '72px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.5rem',
          alignItems: 'center',
          padding: '0.9rem',
          borderRadius: '12px',
          border: `2px dashed ${locked ? (given === expected ? '#10b981' : '#ef4444') : 'var(--pk-border)'}`,
          background: 'var(--pk-surface-solid)',
          marginBottom: '1rem',
        }}
      >
        {picked.length === 0 && (
          <span style={{ direction: 'ltr', color: 'var(--pk-text-secondary)', fontSize: '0.9rem' }}>
            Cliquez les mots dans le bon ordre…
          </span>
        )}
        {picked.map((token, i) => (
          <button
            key={`${token}-${i}`}
            disabled={locked}
            onClick={() => setPicked((p) => p.filter((_, k) => k !== i))}
            style={{
              padding: '0.4rem 0.9rem',
              borderRadius: '10px',
              background: 'var(--pk-primary)',
              color: 'white',
              cursor: locked ? 'default' : 'pointer',
            }}
          >
            <ArabicText size="1.5rem" color="white" noRoman>{token}</ArabicText>
          </button>
        ))}
      </div>

      {/* Jetons disponibles */}
      <div style={{ direction: 'rtl', display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.2rem' }}>
        {remaining.map((token, i) => (
          <button
            key={`${token}-${i}`}
            disabled={locked}
            onClick={() => setPicked((p) => [...p, token])}
            style={{
              padding: '0.4rem 0.9rem',
              borderRadius: '10px',
              border: '1px solid var(--pk-border)',
              background: 'var(--pk-surface)',
              cursor: locked ? 'default' : 'pointer',
            }}
          >
            <ArabicText size="1.5rem" noRoman>{token}</ArabicText>
          </button>
        ))}
      </div>

      {!locked ? (
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <button
            onClick={() => onSubmit(picked.join(' '))}
            disabled={picked.length !== exercise.answer.length}
            className="bg-gradient-primary"
            style={{
              flex: 1, padding: '0.9rem', borderRadius: '12px', color: 'white',
              fontWeight: 'bold',
              opacity: picked.length === exercise.answer.length ? 1 : 0.45,
              cursor: picked.length === exercise.answer.length ? 'pointer' : 'not-allowed',
            }}
          >
            Valider la phrase
          </button>
          <button
            onClick={() => setPicked([])}
            className="action-btn"
            style={{ width: 'auto', padding: '0.9rem 1.1rem', borderRadius: '12px' }}
            title="Tout effacer"
          >
            <Undo2 size={18} />
          </button>
        </div>
      ) : (
        given !== expected && (
          <div style={{ padding: '0.9rem', background: 'rgba(16,185,129,0.1)', borderRadius: '10px', border: '1px solid #10b981' }}>
            <div style={{ fontSize: '0.85rem', color: '#10b981', marginBottom: '0.3rem' }}>Ordre attendu</div>
            <div style={{ direction: 'rtl' }}><ArabicText size="1.6rem">{expected}</ArabicText></div>
          </div>
        )
      )}
    </>
  );
};

const MatchCard = ({
  exercise, given, onSubmit, seed,
}: {
  exercise: MatchExercise;
  given: string | null;
  onSubmit: (value: string) => void;
  seed: number;
}) => {
  const lefts = useMemo(() => exercise.pairs.map(([ar]) => ar), [exercise.pairs]);
  const rights = useMemo(() => shuffled(exercise.pairs.map(([, fr]) => fr), seed), [exercise.pairs, seed]);
  const [selected, setSelected] = useState<string | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const locked = given !== null;

  const truth = useMemo(() => Object.fromEntries(exercise.pairs), [exercise.pairs]);
  const usedRights = new Set(Object.values(links));

  const pick = (fr: string) => {
    if (!selected || locked) return;
    setLinks((l) => {
      const next = { ...l };
      for (const [k, v] of Object.entries(next)) if (v === fr) delete next[k];
      next[selected] = fr;
      return next;
    });
    setSelected(null);
  };

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem', marginBottom: '1.2rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {lefts.map((ar) => {
            const linked = links[ar];
            const ok = locked && linked === truth[ar];
            return (
              <button
                key={ar}
                disabled={locked}
                onClick={() => setSelected(selected === ar ? null : ar)}
                style={{
                  padding: '0.7rem', borderRadius: '10px', textAlign: 'center',
                  border: locked
                    ? `2px solid ${ok ? '#10b981' : '#ef4444'}`
                    : selected === ar ? '2px solid var(--pk-primary)' : '1px solid var(--pk-border)',
                  background: linked ? 'var(--pk-surface-solid)' : 'var(--pk-surface)',
                  cursor: locked ? 'default' : 'pointer',
                }}
              >
                <ArabicText size="1.5rem" block>{ar}</ArabicText>
                {linked && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--pk-text-secondary)', marginTop: '0.3rem' }}>
                    → {linked}
                  </div>
                )}
                {locked && !ok && (
                  <div style={{ fontSize: '0.8rem', color: '#10b981', marginTop: '0.2rem' }}>
                    <Check size={13} /> {truth[ar]}
                  </div>
                )}
              </button>
            );
          })}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {rights.map((fr) => (
            <button
              key={fr}
              disabled={locked || usedRights.has(fr)}
              onClick={() => pick(fr)}
              style={{
                padding: '0.9rem 0.7rem', borderRadius: '10px', fontSize: '0.95rem',
                border: '1px solid var(--pk-border)',
                background: usedRights.has(fr) ? 'var(--pk-surface)' : 'var(--pk-surface-solid)',
                color: 'var(--pk-text-primary)',
                opacity: usedRights.has(fr) ? 0.35 : 1,
                cursor: locked || usedRights.has(fr) ? 'default' : 'pointer',
              }}
            >
              {fr}
            </button>
          ))}
        </div>
      </div>

      {!locked && (
        <button
          onClick={() =>
            onSubmit(
              lefts.every((ar) => links[ar] === truth[ar]) ? 'ok' : 'ko',
            )
          }
          disabled={Object.keys(links).length !== lefts.length}
          className="bg-gradient-primary"
          style={{
            width: '100%', padding: '0.9rem', borderRadius: '12px', color: 'white', fontWeight: 'bold',
            opacity: Object.keys(links).length === lefts.length ? 1 : 0.45,
          }}
        >
          Valider les associations
        </button>
      )}
    </>
  );
};

/* ─── Construction d'un mot à partir de ses lettres ────────────────────── */

/**
 * L'étudiant reçoit les lettres isolées et doit les remettre dans l'ordre.
 * L'intérêt est double : il faut connaître la suite des lettres, et l'on voit
 * les formes liées apparaître à mesure que le mot se construit — exactement
 * ce que la leçon sur les quatre formes explique en théorie.
 */
const BuildCard = ({
  exercise, given, onSubmit, seed,
}: {
  exercise: BuildExercise;
  given: string | null;
  onSubmit: (value: string) => void;
  seed: number;
}) => {
  const target = useMemo(() => splitLetters(exercise.word), [exercise.word]);
  const pool = useMemo(() => shuffled(target, seed), [target, seed]);
  const [placed, setPlaced] = useState<number[]>([]);
  const locked = given !== null;

  const usedCount = new Map<string, number>();
  placed.forEach((i) => {
    const k = pool[i].full;
    usedCount.set(k, (usedCount.get(k) ?? 0) + 1);
  });

  const word = placed.map((i) => pool[i].full).join('');
  const complete = placed.length === target.length;
  const right = locked && compareArabic(given, exercise.word).accepted;

  return (
    <>
      <div className="stack stack--2" style={{ textAlign: 'center', marginBottom: 'var(--sp-4)' }}>
        <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{exercise.meaning}</div>
        <div className="muted" style={{ fontSize: '0.88rem' }}>
          {target.length} lettres à remettre dans l’ordre, de droite à gauche
        </div>
      </div>

      {/* Mot en construction */}
      <div
        className={`dropzone ${locked ? (right ? 'dropzone--right' : 'dropzone--wrong') : word ? 'dropzone--filled' : ''}`}
        style={{ marginBottom: 'var(--sp-4)' }}
      >
        {word ? (
          <span className="arabic-text" style={{ fontSize: 'clamp(1.9rem, 7vw, 2.6rem)', color: 'var(--pk-text-primary)' }}>
            {word}
          </span>
        ) : (
          <span className="muted" style={{ direction: 'ltr', fontSize: '0.9rem' }}>
            Cliquez les lettres une à une…
          </span>
        )}
      </div>

      {/* Lettres disponibles */}
      <div className="tiles" style={{ marginBottom: 'var(--sp-4)' }}>
        {pool.map((tile, i) => {
          const isPlaced = placed.includes(i);
          return (
            <button
              key={i}
              type="button"
              className={`tile ${isPlaced ? 'tile--used' : ''}`}
              disabled={locked || isPlaced}
              onClick={() => setPlaced((p) => [...p, i])}
              aria-label={`Lettre ${tile.bare}`}
            >
              {tile.bare}
            </button>
          );
        })}
      </div>

      {!locked ? (
        <div className="row" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPlaced([])} disabled={!placed.length}>
            <Undo2 size={15} /> Recommencer
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!complete}
            onClick={() => onSubmit(word)}
          >
            Valider le mot
          </button>
        </div>
      ) : (
        !right && (
          <div className="feedback feedback--ok">
            <div className="muted" style={{ fontSize: '0.84rem' }}>Le mot s’écrivait</div>
            <div style={{ direction: 'rtl' }}>
              <ArabicText size="2rem" forceRoman>{exercise.word}</ArabicText>
            </div>
          </div>
        )
      )}
    </>
  );
};

/* ─── Saisie libre au clavier arabe ────────────────────────────────────── */

/**
 * Le seul exercice où l'étudiant produit de l'arabe au lieu de le reconnaître.
 * Les voyelles manquantes sont acceptées : c'est ainsi que l'arabe s'écrit
 * hors manuels. Voir `compareArabic` pour la gradation des réponses.
 */
/* ──────────────────────────────────────────────────────────────────────────
   Écoute : le son d'abord, le texte seulement après la réponse.

   Toute la difficulté est là : tant que l'écrit est visible, on ne mesure
   qu'une lecture. On masque donc la phrase, on laisse réécouter librement,
   et on la dévoile avec sa traduction une fois la réponse donnée.
────────────────────────────────────────────────────────────────────────── */
const ListenCard = ({
  exercise, options, given, onPick,
}: {
  exercise: ListenExercise;
  options: string[];
  given: string | null;
  onPick: (value: string) => void;
}) => {
  const locked = given !== null;
  return (
    <>
      <div className="listen-stage">
        <SpeakButton text={exercise.audio} withSlow size="lg" label="la phrase" />
        <p className="listen-stage__hint">
          {locked ? 'Le texte :' : 'Écoutez autant de fois que nécessaire.'}
        </p>
        {locked && (
          <div className="listen-stage__reveal">
            <ArabicText size="1.7rem" block>{exercise.audio}</ArabicText>
            {exercise.meaning && <p className="muted">{exercise.meaning}</p>}
          </div>
        )}
      </div>

      <div className="stack stack--2">
        {options.map((opt) => {
          const state = given === null
            ? 'idle'
            : opt === exercise.answer
              ? (given === exercise.answer ? 'right' : 'missed')
              : opt === given ? 'wrong' : 'idle';
          return (
            <button
              key={opt}
              disabled={locked}
              onClick={() => onPick(opt)}
              style={optionStyle(state as 'idle' | 'right' | 'wrong' | 'missed')}
            >
              <MixedText size="1.5rem">{opt}</MixedText>
            </button>
          );
        })}
      </div>
    </>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
   Transformation : appliquer une règle, pas la reconnaître.
────────────────────────────────────────────────────────────────────────── */
const TransformCard = ({
  exercise, given, onSubmit,
}: {
  exercise: TransformExercise;
  given: string | null;
  onSubmit: (value: string) => void;
}) => {
  const [draft, setDraft] = useState('');
  const locked = given !== null;

  return (
    <>
      <div className="transform-stage">
        <span className="transform-stage__label">{exercise.instruction}</span>
        <ArabicText size="2.1rem" block>{exercise.source}</ArabicText>
        {exercise.meaning && <p className="muted">{exercise.meaning}</p>}
      </div>

      {locked ? (
        <div className="kbd__display" dir="rtl">
          <ArabicText size="1.9rem">{given || '—'}</ArabicText>
        </div>
      ) : (
        <ArabicKeyboard
          value={draft}
          onChange={setDraft}
          onSubmit={() => draft.trim() && onSubmit(draft.trim())}
        />
      )}
    </>
  );
};

const WriteCard = ({
  exercise, given, onSubmit,
}: {
  exercise: WriteExercise;
  given: string | null;
  onSubmit: (value: string) => void;
}) => {
  const [draft, setDraft] = useState(exercise.starter ?? '');
  const locked = given !== null;
  const verdict = locked ? compareArabic(given, exercise.answer) : null;

  return (
    <>
      <div className="stack stack--2" style={{ textAlign: 'center', marginBottom: 'var(--sp-4)' }}>
        <div style={{ fontSize: '1.3rem', fontWeight: 700 }}>{exercise.prompt}</div>
      </div>

      {locked ? (
        <div className="stack stack--3">
          <div className={`dropzone ${verdict!.accepted ? 'dropzone--right' : 'dropzone--wrong'}`}>
            <span className="arabic-text" style={{ fontSize: 'clamp(1.9rem, 7vw, 2.6rem)', color: 'var(--pk-text-primary)' }}>
              {given}
            </span>
          </div>
          {!verdict!.accepted && (
            <div className="feedback feedback--ok">
              <div className="muted" style={{ fontSize: '0.84rem' }}>La forme attendue</div>
              <div style={{ direction: 'rtl' }}>
                <ArabicText size="2rem" forceRoman>{exercise.answer}</ArabicText>
              </div>
            </div>
          )}
        </div>
      ) : (
        <ArabicKeyboard
          value={draft}
          onChange={setDraft}
          onSubmit={() => draft.trim() && onSubmit(draft.trim())}
          placeholder="Écrivez le mot en arabe…"
        />
      )}
    </>
  );
};

/* ─── Runner ───────────────────────────────────────────────────────────── */

export const ExerciseRunner = ({ exercises, attemptKey, onFinish }: Props) => {
  const [step, setStep] = useState(0);
  const [given, setGiven] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<ExerciseOutcome[]>([]);

  const exercise = exercises[step];
  const kind = exerciseType(exercise);
  const seed = step + attemptKey * 101;

  const options = useMemo(() => {
    if (kind === 'qcm' || kind === 'fill' || kind === 'listen') {
      return shuffled((exercise as { options: string[] }).options, seed);
    }
    return [];
  }, [exercise, kind, seed]);

  const correctValue = (() => {
    if (kind === 'order') return (exercise as OrderExercise).answer.join(' ');
    if (kind === 'match') return 'ok';
    if (kind === 'build') return (exercise as BuildExercise).word;
    return (exercise as { answer: string }).answer;
  })();

  /**
   * Les exercices de production (construction, écriture) acceptent une
   * réponse sans voyelles : c'est ainsi que l'arabe s'écrit réellement.
   * Les autres types demandent une égalité stricte.
   */
  const judge = (value: string) =>
    kind === 'build' || kind === 'write' || kind === 'transform'
      ? compareArabic(value, correctValue).accepted
      : value === correctValue;

  const submit = (value: string) => {
    if (given !== null) return;
    setGiven(value);
    setOutcomes((o) => [...o, { index: step, correct: judge(value), given: value }]);
  };

  const next = () => {
    if (step + 1 < exercises.length) {
      setStep(step + 1);
      setGiven(null);
    } else {
      const score = outcomes.filter((o) => o.correct).length;
      onFinish(score, exercises.length, outcomes);
    }
  };

  const isCorrect = given !== null && judge(given);
  /* Les exercices de production expliquent *pourquoi* une graphie approchée
     est acceptée (voyelles absentes, support de hamza), au lieu de la valider
     en silence. */
  const spellingNote =
    given !== null && (kind === 'build' || kind === 'write' || kind === 'transform')
      ? compareArabic(given, correctValue).note
      : null;
  const answeredCount = outcomes.length;
  const runningScore = outcomes.filter((o) => o.correct).length;

  return (
    <div key={attemptKey} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      {/* Progression */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
          <span style={{ color: 'var(--pk-text-secondary)' }}>
            Question {step + 1} / {exercises.length}
          </span>
          <span style={{ fontWeight: 600, color: 'var(--pk-text-secondary)' }}>
            {runningScore} / {answeredCount || '—'} juste{runningScore > 1 ? 's' : ''}
          </span>
        </div>
        <div style={{ height: '6px', background: 'var(--pk-surface-solid)', borderRadius: '6px', overflow: 'hidden' }}>
          <div
            style={{
              width: `${((step + (given !== null ? 1 : 0)) / exercises.length) * 100}%`,
              height: '100%',
              background: 'var(--pk-primary)',
              transition: 'width 0.3s ease',
            }}
          />
        </div>
      </div>

      {/* Consigne */}
      <h3 style={{ fontSize: '1.2rem', lineHeight: 1.5, margin: 0 }}>
        {/* Un signe cité seul dans l'énoncé — « À quoi sert la Chadda (ـّ) ? »
            — reçoit le même cercle porteur que dans l'alphabet. */}
        {withDiacritics(exercise.question) ?? <MixedText size="1.6rem">{exercise.question}</MixedText>}
      </h3>

      {/* Corps de l'exercice */}
      {(kind === 'qcm' || kind === 'fill') && (
        <ChoiceCard
          options={options}
          answer={correctValue}
          given={given}
          onPick={submit}
          sentence={kind === 'fill' ? (exercise as { sentence: string }).sentence : undefined}
          hint={kind === 'fill' ? (exercise as { hint?: string }).hint : undefined}
        />
      )}
      {kind === 'order' && (
        <OrderCard
          key={`${attemptKey}-${step}`}
          exercise={exercise as OrderExercise}
          given={given}
          onSubmit={submit}
          seed={seed}
        />
      )}
      {kind === 'match' && (
        <MatchCard
          key={`${attemptKey}-${step}`}
          exercise={exercise as MatchExercise}
          given={given}
          onSubmit={submit}
          seed={seed}
        />
      )}
      {kind === 'build' && (
        <BuildCard
          key={`${attemptKey}-${step}`}
          exercise={exercise as BuildExercise}
          given={given}
          onSubmit={submit}
          seed={seed}
        />
      )}
      {kind === 'write' && (
        <WriteCard
          key={`${attemptKey}-${step}`}
          exercise={exercise as WriteExercise}
          given={given}
          onSubmit={submit}
        />
      )}
      {kind === 'listen' && (
        <ListenCard
          key={`${attemptKey}-${step}`}
          exercise={exercise as ListenExercise}
          options={options}
          given={given}
          onPick={submit}
        />
      )}
      {kind === 'transform' && (
        <TransformCard
          key={`${attemptKey}-${step}`}
          exercise={exercise as TransformExercise}
          given={given}
          onSubmit={submit}
        />
      )}

      {/* Correction */}
      {given !== null && (
        <div className={`feedback animate-fade-in ${isCorrect ? (spellingNote ? 'feedback--warn' : 'feedback--ok') : 'feedback--bad'}`}>
          <div className="feedback__head" style={{ color: isCorrect ? (spellingNote ? 'var(--c-warn)' : 'var(--c-ok)') : 'var(--c-danger)' }}>
            {isCorrect ? <CheckCircle size={20} /> : <XCircle size={20} />}
            {isCorrect ? (spellingNote ? 'Accepté' : 'Correct') : 'Pas tout à fait'}
          </div>

          {/* Remarque d'orthographe propre aux exercices de production */}
          {spellingNote && (
            <div className="feedback__body">
              <PenLine size={17} style={{ color: 'var(--c-warn)', flexShrink: 0, marginTop: '0.15rem' }} />
              <div>{spellingNote}</div>
            </div>
          )}

          {exercise.explanation && (
            <div className="feedback__body">
              <Lightbulb size={17} style={{ color: 'var(--pk-locked)', flexShrink: 0, marginTop: '0.15rem' }} />
              <div><MixedText size="1.4rem">{exercise.explanation}</MixedText></div>
            </div>
          )}
        </div>
      )}

      {given !== null && (
        <button
          onClick={next}
          className="bg-gradient-primary"
          style={{
            padding: '1rem', borderRadius: '12px', color: 'white', fontWeight: 'bold',
            fontSize: '1.05rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
          }}
        >
          {step + 1 < exercises.length ? 'Question suivante' : 'Voir mon résultat'}
          <ArrowRight size={18} />
        </button>
      )}
    </div>
  );
};

/* ─── Écran de résultat ────────────────────────────────────────────────── */

export const ExerciseResult = ({
  score, total, onRetryAll, onRetryWrong, children,
}: {
  score: number;
  total: number;
  onRetryAll: () => void;
  onRetryWrong: (() => void) | null;
  children?: React.ReactNode;
}) => {
  const ratio = total ? score / total : 0;
  const passed = ratio >= PASS_RATIO;
  const color = passed ? '#10b981' : ratio >= 0.5 ? '#f59e0b' : '#ef4444';

  return (
    <div className="animate-fade-in" style={{ textAlign: 'center', padding: '1.5rem 0' }}>
      <div
        style={{
          width: '130px', height: '130px', borderRadius: '50%', margin: '0 auto 1.5rem',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          background: `conic-gradient(${color} ${ratio * 360}deg, var(--pk-surface-solid) 0deg)`,
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute', inset: '10px', borderRadius: '50%',
            background: 'var(--pk-background)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <span style={{ fontSize: '2rem', fontWeight: 800, color }}>{Math.round(ratio * 100)}%</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--pk-text-secondary)' }}>{score} / {total}</span>
        </div>
      </div>

      <h2 style={{ fontSize: '1.7rem', marginBottom: '0.4rem' }}>
        {ratio === 1 ? 'Sans faute' : passed ? 'Leçon validée' : 'Presque — réessaie'}
      </h2>
      <p style={{ color: 'var(--pk-text-secondary)', marginBottom: '2rem' }}>
        {passed
          ? 'Il faut 80 % pour valider une leçon : c’est fait.'
          : `Il manque ${Math.max(1, Math.ceil(total * PASS_RATIO) - score)} bonne(s) réponse(s) pour atteindre les 80 % requis.`}
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', maxWidth: '340px', margin: '0 auto' }}>
        {onRetryWrong && (
          <button
            onClick={onRetryWrong}
            className="bg-gradient-primary"
            style={{ padding: '0.95rem', borderRadius: '12px', color: 'white', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
          >
            <RotateCcw size={18} /> Refaire mes erreurs
          </button>
        )}
        <button
          onClick={onRetryAll}
          className="action-btn"
          style={{ padding: '0.95rem', borderRadius: '12px', justifyContent: 'center' }}
        >
          Recommencer la série
        </button>
        {children}
      </div>
    </div>
  );
};
