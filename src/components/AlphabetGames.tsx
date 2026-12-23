import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { ArabicText } from './ArabicText';
import SpeakButton from './SpeakButton';
import { buildReviewQueue, masteryBreakdown } from '../utils/progress';
import { shuffled } from '../utils/shuffle';
import type { AlphabetEntry } from '../types/alphabet';

/* ──────────────────────────────────────────────────────────────────────────
   Quatre exercices courts sur les lettres. Les réponses alimentent la
   révision espacée : une lettre n'est acquise qu'après plusieurs réussites
   à des jours d'intervalle, et une erreur la fait redescendre.
────────────────────────────────────────────────────────────────────────── */

type Mode = 'sound' | 'letter' | 'ear' | 'form';

const MODES: { id: Mode; label: string; question: string }[] = [
  { id: 'sound', label: 'Quel son\u202F?', question: 'Comment se prononce cette lettre\u202F?' },
  { id: 'letter', label: 'Quelle lettre\u202F?', question: 'Quelle lettre note ce son\u202F?' },
  { id: 'ear', label: 'À l’oreille', question: 'Quelle lettre est nommée\u202F?' },
  { id: 'form', label: 'Quelle forme\u202F?', question: 'À quelle lettre appartient cette forme\u202F?' },
];

type Question = { letter: AlphabetEntry; form: string; options: AlphabetEntry[] };

const AlphabetGames = ({ letters }: { letters: AlphabetEntry[] }) => {
  const { progress, review } = useAppContext();
  const [mode, setMode] = useState<Mode>('sound');

  const draw = (forMode: Mode, avoid?: string): Question => {
    const eligible = letters.filter((l) => l.id !== avoid && (forMode !== 'form' || l.forms));
    // Les lettres à revoir d'abord, puis quelques nouvelles : on n'en
    // mélange pas vingt-huit d'un coup.
    const queue = buildReviewQueue(progress, 'letter', eligible, 6);
    const pool = queue.length ? queue.slice(0, 8) : eligible;
    const letter = pool[Math.floor(Math.random() * pool.length)];
    const seed = Math.floor(Math.random() * 1e6);
    const others = shuffled(eligible.filter((l) => l.id !== letter.id), seed).slice(0, 3);
    const forms = (letter.forms ?? [letter.letter]).slice(1);
    return {
      letter,
      form: forms[seed % Math.max(1, forms.length)] ?? letter.letter,
      options: shuffled([letter, ...others], seed + 1),
    };
  };

  const [question, setQuestion] = useState<Question>(() => draw('sound'));
  const [picked, setPicked] = useState<string | null>(null);
  const [session, setSession] = useState({ right: 0, total: 0 });

  const { letter } = question;
  const correct = picked === letter.id;
  const mastery = masteryBreakdown(progress, 'letter', letters.map((l) => l.id));

  const next = (m: Mode = mode) => { setQuestion(draw(m, letter.id)); setPicked(null); };
  const choose = (id: string) => {
    if (picked) return;
    setPicked(id);
    review('letter', letter.id, id === letter.id);
    setSession((s) => ({ right: s.right + (id === letter.id ? 1 : 0), total: s.total + 1 }));
  };

  return (
    <section className="game" data-session={session.total > 0 || undefined}>
      <div className="chips" role="tablist" aria-label="Exercice">
        {MODES.map((m) => (
          <button key={m.id} role="tab" className="chip" aria-selected={m.id === mode} aria-pressed={m.id === mode} onClick={() => { setMode(m.id); next(m.id); }}>
            {m.label}
          </button>
        ))}
      </div>

      <div className="panel game__card">
        <p className="game__question">{MODES.find((m) => m.id === mode)!.question}</p>
        <div className="game__prompt">
          {mode === 'letter' && <strong>{letter.sound}</strong>}
          {mode === 'ear' && <SpeakButton key={letter.id} text={letter.nameArabic} size="lg" label="la lettre" />}
          {(mode === 'sound' || mode === 'form') && (
            <ArabicText size="clamp(4rem, 18vw, 6rem)" noRoman>{mode === 'form' ? question.form : letter.letter}</ArabicText>
          )}
        </div>

        <div className="ex-options ex-options--compact">
          {question.options.map((o) => {
            const state = !picked ? '' : o.id === letter.id ? (correct ? 'is-right' : 'is-missed') : o.id === picked ? 'is-wrong' : 'is-idle';
            return (
              <button key={o.id} type="button" className={`ex-option ${state}`} disabled={Boolean(picked)} onClick={() => choose(o.id)}>
                <span className="ex-option__text">
                  {mode === 'sound' ? o.sound : <ArabicText size="1.9rem" noRoman>{o.letter}</ArabicText>}
                </span>
              </button>
            );
          })}
        </div>

        {picked && (
          <>
            <div className={`ex-feedback ${correct ? 'is-right' : 'is-wrong'}`} role="status">
              <p className="ex-feedback__head">{correct ? 'Correct' : `C’était ${letter.name}`}</p>
              <p><ArabicText size="1.4rem" noRoman>{letter.letter}</ArabicText> {letter.how}</p>
            </div>
            <button type="button" className="btn btn--primary btn--lg btn--block" onClick={() => next()} autoFocus>
              Lettre suivante <ArrowRight size={18} />
            </button>
          </>
        )}
      </div>

      <p className="muted game__score">
        {session.total > 0 && `${session.right} sur ${session.total} dans cette séance. `}
        {mastery.acquis} lettre{mastery.acquis > 1 ? 's' : ''} mémorisée{mastery.acquis > 1 ? 's' : ''} sur {mastery.total}.
        Une lettre l’est après quatre réussites à des jours d’intervalle.
      </p>
    </section>
  );
};

export default AlphabetGames;
