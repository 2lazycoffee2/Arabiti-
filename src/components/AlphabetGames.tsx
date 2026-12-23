import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { ArabicText } from './ArabicText';
import { masteryBreakdown, buildReviewQueue, MAX_BOX } from '../utils/progress';
import { Check, X } from 'lucide-react';
import type { AlphabetEntry } from '../types/alphabet';

/* ──────────────────────────────────────────────────────────────────────────
   Jeux de l'alphabet.

   Auparavant, une seule bonne réponse suffisait à marquer une lettre comme
   « apprise » pour toujours : la barre atteignait 100 % en un quart d'heure
   sans rien garantir. Les réponses alimentent désormais la révision espacée,
   et une erreur fait redescendre la lettre.
────────────────────────────────────────────────────────────────────────── */

type Mode = 'letter-to-sound' | 'sound-to-letter' | 'form-to-letter';

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'letter-to-sound', label: 'Quel son ?', hint: 'On vous montre la lettre, trouvez sa prononciation.' },
  { id: 'sound-to-letter', label: 'Quelle lettre ?', hint: 'On vous donne le son, retrouvez la lettre.' },
  { id: 'form-to-letter', label: 'Quelle forme ?', hint: 'On vous montre une forme liée, retrouvez la lettre isolée.' },
];

type Question = {
  letter: AlphabetEntry;
  /** Forme attachée tirée au sort, pour le mode « Quelle forme ? ». */
  shownForm: string;
  formLabel: string;
  options: string[];
};

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const AlphabetGames = ({ data }: { data: AlphabetEntry[] }) => {
  const { progress, review } = useAppContext();
  const letters = useMemo(() => data.filter((l) => l.category === 'Lettres'), [data]);
  const letterIds = useMemo(() => letters.map((l) => l.id), [letters]);

  const [mode, setMode] = useState<Mode>('letter-to-sound');
  const [question, setQuestion] = useState<Question | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [session, setSession] = useState({ right: 0, wrong: 0 });

  const mastery = masteryBreakdown(progress, 'letter', letterIds);
  const pct = mastery.total ? Math.round((mastery.acquis / mastery.total) * 100) : 0;

  const answerOf = useCallback(
    (letter: AlphabetEntry) => (mode === 'letter-to-sound' ? letter.pronunciation : letter.letter),
    [mode],
  );

  const nextQuestion = useCallback(() => {
    if (!letters.length) return;
    // Les lettres dues passent devant : on révise ce qui est fragile.
    const queue = buildReviewQueue(progress, 'letter', letters, letters.length);
    const pool = queue.length ? queue : letters;
    const letter = pool[Math.floor(Math.random() * Math.min(pool.length, 8))] ?? pool[0];

    const others = shuffle(letters.filter((l) => l.id !== letter.id)).slice(0, 3);
    const options = shuffle(
      [letter, ...others].map((l) => (mode === 'letter-to-sound' ? l.pronunciation : l.letter)),
    );

    // Formes attachées disponibles pour cette lettre (hamza n'en a aucune).
    const forms = (
      [
        ['initiale', letter.initial],
        ['médiane', letter.medial],
        ['finale', letter.final],
      ] as const
    ).filter(([, form]) => form && form !== '-');
    const [formLabel, shownForm] = forms.length
      ? forms[Math.floor(Math.random() * forms.length)]
      : (['isolée', letter.isolated] as const);

    setQuestion({ letter, shownForm, formLabel, options });
    setPicked(null);
  }, [letters, mode, progress]);

  useEffect(() => {
    if (!question) nextQuestion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question]);

  if (!question) return null;

  const answer = answerOf(question.letter);
  const correct = picked === answer;

  const choose = (option: string) => {
    if (picked !== null) return;
    setPicked(option);
    const isRight = option === answer;
    review('letter', question.letter.id, isRight);
    setSession((s) => ({ right: s.right + (isRight ? 1 : 0), wrong: s.wrong + (isRight ? 0 : 1) }));
  };

  const activeMode = MODES.find((m) => m.id === mode)!;

  return (
    <div
      className="animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', maxWidth: '760px', margin: '0 auto', width: '100%' }}
    >
      {/* Sélecteur de mode */}
      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => { setMode(m.id); setQuestion(null); setPicked(null); }}
            style={{
              padding: '0.55rem 1.1rem', borderRadius: '10px', fontSize: '0.88rem', fontWeight: 600,
              background: mode === m.id ? 'var(--pk-primary)' : 'var(--pk-surface-solid)',
              color: mode === m.id ? 'white' : 'var(--pk-text-secondary)',
              border: `1px solid ${mode === m.id ? 'var(--pk-primary)' : 'var(--pk-border)'}`,
            }}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p style={{ textAlign: 'center', color: 'var(--pk-text-secondary)', fontSize: '0.88rem', margin: 0 }}>
        {activeMode.hint}
      </p>

      {/* Progression */}
      <div className="glass-panel" style={{ padding: '1.2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.7rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3 style={{ margin: 0, fontSize: '1rem' }}>Mémorisation de l'alphabet</h3>
          <span style={{ fontWeight: 'bold', color: 'var(--pk-primary)' }}>{pct} %</span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, var(--pk-primary), var(--pk-secondary))' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--pk-text-secondary)', marginTop: '0.6rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span>
            {mastery.acquis} / {mastery.total} lettres mémorisées
            {mastery.fragile > 0 && ` · ${mastery.fragile} encore fragile${mastery.fragile > 1 ? 's' : ''}`}
          </span>
          <span>
            Séance : <span style={{ color: 'var(--c-ok)' }}>{session.right} <Check size={13} /></span> · <span style={{ color: 'var(--c-danger)' }}>{session.wrong} <X size={13} /></span>
          </span>
        </div>
      </div>

      {/* Question */}
      <div className="glass-panel" style={{ textAlign: 'center', padding: 'clamp(1.5rem, 5vw, 2.5rem) 1.5rem' }}>
        <div style={{ fontSize: '0.82rem', color: 'var(--pk-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '1rem' }}>
          {mode === 'letter-to-sound' && 'Quel est le son de cette lettre ?'}
          {mode === 'sound-to-letter' && `Quelle lettre fait le son « ${question.letter.pronunciation} » ?`}
          {mode === 'form-to-letter' && `Cette forme ${question.formLabel} appartient à quelle lettre ?`}
        </div>

        {mode === 'sound-to-letter' ? (
          <div style={{ fontSize: 'clamp(2rem, 9vw, 3.4rem)', fontWeight: 800, color: 'var(--pk-primary)', margin: '1rem 0' }}>
            {question.letter.pronunciation}
          </div>
        ) : (
          <ArabicText
            size="clamp(4rem, 18vw, 7rem)"
            color="var(--pk-primary)"
            noRoman
            block
            style={{ margin: '0.5rem 0' }}
          >
            {mode === 'form-to-letter' ? question.shownForm : question.letter.letter}
          </ArabicText>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.7rem', marginTop: '1.5rem' }}>
          {question.options.map((option) => {
            const state = picked === null
              ? 'idle'
              : option === answer ? 'right'
                : option === picked ? 'wrong' : 'idle';
            return (
              <button
                key={option}
                disabled={picked !== null}
                onClick={() => choose(option)}
                style={{
                  padding: '1.1rem 0.8rem', borderRadius: '12px', fontWeight: 'bold',
                  fontSize: mode === 'letter-to-sound' ? '1.05rem' : '1.8rem',
                  border: state === 'right' ? '2px solid #10b981'
                    : state === 'wrong' ? '2px solid #ef4444'
                      : '1px solid var(--pk-border)',
                  background: state === 'right' ? 'rgba(16,185,129,0.14)'
                    : state === 'wrong' ? 'rgba(239,68,68,0.14)'
                      : 'var(--pk-surface-solid)',
                  color: 'var(--pk-text-primary)',
                  opacity: picked !== null && state === 'idle' ? 0.45 : 1,
                  transition: 'all 0.15s ease',
                }}
              >
                {mode === 'letter-to-sound'
                  ? option
                  : <ArabicText size="1.9rem" noRoman>{option}</ArabicText>}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div
            className="animate-fade-in"
            style={{
              marginTop: '1.5rem', padding: '1rem', borderRadius: '12px',
              background: correct ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
              border: `1px solid ${correct ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)'}`,
              display: 'flex', flexDirection: 'column', gap: '0.8rem', alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 'bold', color: correct ? '#10b981' : '#ef4444' }}>
              {correct ? <Check size={18} /> : <X size={18} />}
              {correct ? 'Exact' : `C'était ${question.letter.name}`}
            </div>
            <div style={{ fontSize: '0.9rem', color: 'var(--pk-text-secondary)', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <ArabicText size="1.6rem" noRoman>{question.letter.letter}</ArabicText>
              <span>
                <strong>{question.letter.name}</strong> — son « {question.letter.pronunciation} », noté{' '}
                <span className="roman-text">{question.letter.transliteration}</span>
              </span>
            </div>
            <button
              onClick={nextQuestion}
              className="bg-gradient-primary"
              style={{ padding: '0.8rem 1.8rem', borderRadius: '10px', color: 'white', fontWeight: 'bold' }}
            >
              Lettre suivante →
            </button>
          </div>
        )}
      </div>

      <p style={{ textAlign: 'center', color: 'var(--pk-text-secondary)', fontSize: '0.85rem', lineHeight: 1.6 }}>
        Une lettre n'est comptée comme mémorisée qu'après {MAX_BOX} bonnes
        réponses à des jours d'intervalle. Une erreur la fait redescendre.
      </p>
    </div>
  );
};

export default AlphabetGames;
