import { useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import rawConjugations from '../data/conjugations.json';
import {
  ArrowLeft, CheckCircle, XCircle, Edit3, BookOpen, Brain,
  ChevronRight, ChevronLeft, RotateCcw, Lightbulb, Info,
} from 'lucide-react';
import { ArabicText } from '../components/ArabicText';
import SpeakButton from '../components/SpeakButton';
import { buildReviewQueue, dueCount } from '../utils/progress';

/* ──────────────────────────────────────────────────────────────────────────
   Conjugaison.

   Changements par rapport à la version précédente :
   - les données séparent l'arabe du français, au lieu d'une chaîne
     « كَتَبْتُ - j'ai écrit » qu'il fallait découper sur « - » ;
   - le quiz se termine par un écran de résultat et enregistre le score, au
     lieu de revenir au menu sans rien dire ;
   - les niveaux sont des étiquettes des données ; « Difficile » ne reprenait
     pas tous les verbes, niveaux faciles compris ;
   - l'ordre des flashcards suit les révisions dues, pas l'ordre du fichier.
────────────────────────────────────────────────────────────────────────── */

type Form = { ar: string; fr: string };
type Persons = Record<string, Form>;
type TenseForms = { singular: Persons; dual?: Persons; plural?: Persons };

type Verb = {
  id: string;
  arabic: string;
  present: string;
  root: string;
  translation: string;
  type: string;
  typeLabel: string;
  level: 'easy' | 'medium' | 'hard';
  note?: string;
  conjugations: {
    past: TenseForms;
    present: TenseForms;
    future: TenseForms;
    imperative?: TenseForms;
  };
};

const verbs = rawConjugations as Verb[];

const LEVELS = {
  easy: { label: 'Facile', description: 'Verbes sains de forme I', color: '#10b981', questions: 10 },
  medium: { label: 'Intermédiaire', description: 'Verbes creux, assimilés, à hamza', color: '#f59e0b', questions: 15 },
  hard: { label: 'Difficile', description: 'Redoublés, formes dérivées, impératif', color: '#ef4444', questions: 20 },
} as const;

type Difficulty = keyof typeof LEVELS;

const TENSES = {
  past: { label: 'Passé', emoji: '⏰', hint: 'الماضي' },
  present: { label: 'Présent', emoji: '⌛', hint: 'المضارع' },
  future: { label: 'Futur', emoji: '🔮', hint: 'سـ + المضارع' },
  imperative: { label: 'Impératif', emoji: '📣', hint: 'الأمر' },
} as const;

type Tense = keyof typeof TENSES;

const PERSONS: Record<string, { pronoun: string; phonetic: string; translation: string }> = {
  '1st': { pronoun: 'أَنَا', phonetic: 'ʾanā', translation: 'je' },
  '2nd_m': { pronoun: 'أَنْتَ', phonetic: 'ʾanta', translation: 'tu (m)' },
  '2nd_f': { pronoun: 'أَنْتِ', phonetic: 'ʾanti', translation: 'tu (f)' },
  '3rd_m': { pronoun: 'هُوَ', phonetic: 'huwa', translation: 'il' },
  '3rd_f': { pronoun: 'هِيَ', phonetic: 'hiya', translation: 'elle' },
  '2nd_dual': { pronoun: 'أَنْتُمَا', phonetic: 'ʾantumā', translation: 'vous deux' },
  '3rd_m_dual': { pronoun: 'هُمَا', phonetic: 'humā', translation: 'eux deux' },
  '3rd_f_dual': { pronoun: 'هُمَا', phonetic: 'humā', translation: 'elles deux' },
  '1st_pl': { pronoun: 'نَحْنُ', phonetic: 'naḥnu', translation: 'nous' },
  '2nd_m_pl': { pronoun: 'أَنْتُمْ', phonetic: 'ʾantum', translation: 'vous (m)' },
  '2nd_f_pl': { pronoun: 'أَنْتُنَّ', phonetic: 'ʾantunna', translation: 'vous (f)' },
  '3rd_m_pl': { pronoun: 'هُمْ', phonetic: 'hum', translation: 'ils' },
  '3rd_f_pl': { pronoun: 'هُنَّ', phonetic: 'hunna', translation: 'elles' },
};

const NUMBER_LABEL = { singular: 'Singulier', dual: 'Duel', plural: 'Pluriel' } as const;
type NumberKey = keyof typeof NUMBER_LABEL;

/** Clé de `PERSONS` pour un couple nombre + personne. */
const personKey = (num: NumberKey, person: string) =>
  num === 'singular' ? person : num === 'dual' ? `${person}_dual` : `${person}_pl`;

/** Toutes les cases d'un temps donné, à plat. */
function flatten(verb: Verb, tense: Tense) {
  const forms = verb.conjugations[tense];
  if (!forms) return [];
  return (['singular', 'dual', 'plural'] as const).flatMap((num) => {
    const group = forms[num];
    if (!group) return [];
    return Object.entries(group).map(([person, form]) => ({
      num: num as NumberKey,
      person,
      key: personKey(num, person),
      form,
    }));
  });
}

const availableTenses = (verb: Verb): Tense[] =>
  (['past', 'present', 'future', 'imperative'] as Tense[]).filter((t) => verb.conjugations[t]);

/* Niveau « Difficile » : le libellé promettait des verbes complexes, mais le
   filtre renvoyait l'ensemble du corpus, verbes faciles inclus. */
const verbsFor = (level: Difficulty) => verbs.filter((v) => v.level === level);

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type Mode = 'menu' | 'flashcard' | 'quiz' | 'result';

type Question = {
  verb: Verb;
  tense: Tense;
  num: NumberKey;
  person: string;
  key: string;
  answer: string;
  options: string[];
};

/** Distracteurs : d'autres personnes du même verbe au même temps. */
function makeQuestion(level: Difficulty): Question | null {
  const pool = verbsFor(level);
  if (!pool.length) return null;
  const verb = pool[Math.floor(Math.random() * pool.length)];
  const tenses = availableTenses(verb);
  const tense = tenses[Math.floor(Math.random() * tenses.length)];
  const cells = flatten(verb, tense).filter((c) => c.form.ar);
  if (cells.length < 2) return null;

  const target = cells[Math.floor(Math.random() * cells.length)];
  const distractors = shuffle(
    cells.filter((c) => c.form.ar !== target.form.ar).map((c) => c.form.ar),
  );
  const options = shuffle([target.form.ar, ...Array.from(new Set(distractors)).slice(0, 3)]);

  return {
    verb, tense, num: target.num, person: target.person, key: target.key,
    answer: target.form.ar, options,
  };
}

const Conjugaison = () => {
  const { progress, review, setKnown, submitQuiz } = useAppContext();

  const [mode, setMode] = useState<Mode>('menu');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');

  /* ── Quiz ──────────────────────────────────────────────────────────── */
  const [question, setQuestion] = useState<Question | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [score, setScore] = useState(0);

  /* ── Flashcards ────────────────────────────────────────────────────── */
  const [deck, setDeck] = useState<Verb[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState<Set<string>>(new Set());
  const [tense, setTense] = useState<Tense>('past');

  const verbIds = useMemo(() => verbs.map((v) => v.id), []);
  const due = dueCount(progress, 'verb', verbIds);

  const startQuiz = useCallback((level: Difficulty) => {
    setDifficulty(level);
    setScore(0);
    setStep(1);
    setPicked(null);
    setQuestion(makeQuestion(level));
    setMode('quiz');
  }, []);

  const startFlashcards = useCallback((level: Difficulty) => {
    const pool = verbsFor(level);
    // Les verbes à revoir passent devant, les nouveaux suivent.
    const ordered = buildReviewQueue(progress, 'verb', pool, pool.length);
    setDifficulty(level);
    setDeck(ordered.length ? ordered : pool);
    setCardIndex(0);
    setFlipped(new Set());
    setTense('past');
    setMode('flashcard');
  }, [progress]);

  const answer = (option: string) => {
    if (picked !== null || !question) return;
    setPicked(option);
    const correct = option === question.answer;
    if (correct) setScore((s) => s + 1);
    review('verb', question.verb.id, correct);
  };

  const nextQuestion = () => {
    const total = LEVELS[difficulty].questions;
    if (step < total) {
      setStep(step + 1);
      setPicked(null);
      setQuestion(makeQuestion(difficulty));
    } else {
      submitQuiz({ kind: 'conjugaison', level: difficulty, score, total });
      setMode('result');
    }
  };

  const card = deck[cardIndex];
  // Tous les verbes n'ont pas d'impératif : le temps effectif est dérivé du
  // verbe courant plutôt que corrigé après coup par un effet.
  const shownTense: Tense = card && card.conjugations[tense] ? tense : 'past';

  /* ═══ Menu ═══════════════════════════════════════════════════════════ */
  if (mode === 'menu') {
    return (
      <div className="animate-fade-in" style={{ maxWidth: '920px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <Link to="/" className="action-btn" style={{ borderRadius: '50%', width: '40px', height: '40px', justifyContent: 'center', flexShrink: 0 }}>
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: 'clamp(1.4rem, 5vw, 2rem)' }}>
              <Edit3 size={26} style={{ color: 'var(--pk-primary)' }} />
              Conjugaison
            </h1>
            <p style={{ color: 'var(--pk-text-secondary)', margin: '0.3rem 0 0' }}>
              {verbs.length} verbes · passé, présent, futur et impératif
            </p>
          </div>
        </div>

        {due > 0 && (
          <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', borderLeft: '4px solid var(--pk-accent)' }}>
            <Lightbulb size={20} style={{ color: 'var(--pk-accent)', flexShrink: 0 }} />
            <span style={{ fontSize: '0.95rem' }}>
              <strong>{due} verbe{due > 1 ? 's' : ''}</strong> à revoir aujourd'hui — les flashcards les placent en premier.
            </span>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1.2rem' }}>
          <ModeCard
            icon={<BookOpen size={28} style={{ color: 'var(--pk-primary)' }} />}
            title="Flash Cards"
            description="Parcourez les tableaux de conjugaison, retournez les cartes et marquez les verbes acquis."
            onPick={startFlashcards}
          />
          <ModeCard
            icon={<Brain size={28} style={{ color: 'var(--pk-secondary)' }} />}
            title="Quiz"
            description="Retrouvez la bonne forme parmi quatre propositions du même verbe."
            onPick={startQuiz}
            showCount
          />
        </div>

        {/* Récapitulatif des types de verbes présents */}
        <div className="glass-panel">
          <h3 style={{ margin: '0 0 1rem', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Info size={18} color="var(--pk-text-secondary)" /> Ce que couvre chaque niveau
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {(Object.keys(LEVELS) as Difficulty[]).map((level) => (
              <div key={level} style={{ display: 'flex', gap: '0.8rem', alignItems: 'baseline', flexWrap: 'wrap' }}>
                <span style={{ color: LEVELS[level].color, fontWeight: 700, minWidth: '110px' }}>
                  {LEVELS[level].label}
                </span>
                <span style={{ color: 'var(--pk-text-secondary)', fontSize: '0.9rem', flex: 1, minWidth: '200px' }}>
                  {LEVELS[level].description} — {verbsFor(level).length} verbes
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ═══ Résultat de quiz ═══════════════════════════════════════════════ */
  if (mode === 'result') {
    const total = LEVELS[difficulty].questions;
    const ratio = score / total;
    const color = ratio >= 0.8 ? '#10b981' : ratio >= 0.5 ? '#f59e0b' : '#ef4444';
    return (
      <div className="animate-fade-in" style={{ maxWidth: '520px', margin: '0 auto', textAlign: 'center', paddingTop: '2rem' }}>
        <div
          style={{
            width: '140px', height: '140px', borderRadius: '50%', margin: '0 auto 1.5rem', position: 'relative',
            background: `conic-gradient(${color} ${ratio * 360}deg, var(--pk-surface-solid) 0deg)`,
          }}
        >
          <div
            style={{
              position: 'absolute', inset: '11px', borderRadius: '50%', background: 'var(--pk-background)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <span style={{ fontSize: '2.1rem', fontWeight: 800, color }}>{Math.round(ratio * 100)}%</span>
            <span style={{ fontSize: '0.85rem', color: 'var(--pk-text-secondary)' }}>{score} / {total}</span>
          </div>
        </div>
        <h2 style={{ fontSize: '1.7rem', marginBottom: '0.5rem' }}>
          {ratio === 1 ? 'Sans faute 🎉' : ratio >= 0.8 ? 'Très bon score' : 'À retravailler'}
        </h2>
        <p style={{ color: 'var(--pk-text-secondary)', marginBottom: '2rem' }}>
          Quiz {LEVELS[difficulty].label.toLowerCase()} terminé. Les verbes où vous
          avez hésité reviendront en priorité dans les flashcards.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          <button onClick={() => startQuiz(difficulty)} className="bg-gradient-primary" style={{ padding: '0.95rem', borderRadius: '12px', color: 'white', fontWeight: 'bold' }}>
            Refaire ce quiz
          </button>
          <button onClick={() => startFlashcards(difficulty)} className="action-btn" style={{ padding: '0.95rem', borderRadius: '12px', justifyContent: 'center' }}>
            Revoir les tableaux
          </button>
          <button onClick={() => setMode('menu')} style={{ padding: '0.95rem', borderRadius: '12px', border: '1px solid var(--pk-border)', color: 'var(--pk-text-secondary)' }}>
            Retour au menu
          </button>
        </div>
      </div>
    );
  }

  /* ═══ Flashcards ═════════════════════════════════════════════════════ */
  if (mode === 'flashcard' && card) {
    const mastered = progress.srs[`verb:${card.id}`]?.box === 4;
    const cells = flatten(card, shownTense);

    return (
      <div className="animate-fade-in" style={{ maxWidth: '860px', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button onClick={() => setMode('menu')} className="action-btn" style={{ borderRadius: '50%', width: '40px', height: '40px', justifyContent: 'center', flexShrink: 0 }}>
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.3rem' }}>Flash Cards</h1>
              <span style={{ color: 'var(--pk-text-secondary)', fontSize: '0.85rem' }}>
                {LEVELS[difficulty].label} · {cardIndex + 1} / {deck.length}
              </span>
            </div>
          </div>

          <button
            onClick={() => setKnown('verb', card.id, !mastered)}
            style={{
              padding: '0.5rem 1rem', borderRadius: '20px', fontWeight: 'bold', fontSize: '0.9rem',
              border: `2px solid ${mastered ? '#10b981' : 'var(--pk-border)'}`,
              background: mastered ? 'rgba(16, 185, 129, 0.1)' : 'transparent',
              color: mastered ? '#10b981' : 'var(--pk-text-secondary)',
            }}
          >
            {mastered ? '✓ Acquis' : 'Marquer acquis'}
          </button>
        </div>

        {/* Fiche d'identité du verbe */}
        <div className="glass-panel" style={{ padding: '1.8rem', marginBottom: '1.5rem', textAlign: 'center', border: '2px solid var(--pk-primary)' }}>
          <ArabicText size="3.2rem" color="var(--pk-primary)" block>{card.arabic}</ArabicText>
          <div className="row" style={{ justifyContent: 'center', marginTop: '0.5rem' }}>
            <SpeakButton text={card.arabic} withSlow label={card.translation} />
            <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{card.translation}</div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginTop: '1rem', flexWrap: 'wrap' }}>
            <Chip>Racine {card.root}</Chip>
            <Chip>{card.typeLabel}</Chip>
            <Chip>Inaccompli <ArabicText size="1.1rem" noRoman>{card.present}</ArabicText></Chip>
          </div>
          {card.note && (
            <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.88rem', marginTop: '1rem', lineHeight: 1.6, textAlign: 'left', display: 'flex', gap: '0.5rem' }}>
              <Lightbulb size={16} style={{ color: 'var(--pk-locked)', flexShrink: 0, marginTop: '0.2rem' }} />
              <span>{card.note}</span>
            </p>
          )}
        </div>

        {/* Sélecteur de temps */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          {availableTenses(card).map((t) => (
            <button
              key={t}
              onClick={() => { setTense(t); setFlipped(new Set()); }}
              style={{
                padding: '0.55rem 1rem', borderRadius: '20px', fontWeight: 600, fontSize: '0.9rem',
                background: shownTense === t ? 'var(--pk-primary)' : 'var(--pk-surface)',
                color: shownTense === t ? 'white' : 'var(--pk-text-secondary)',
                border: shownTense === t ? 'none' : '1px solid var(--pk-border)',
              }}
            >
              {TENSES[t].emoji} {TENSES[t].label}
            </button>
          ))}
        </div>

        {/* Grille de conjugaison */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '0.8rem' }}>
          {cells.map(({ num, person, key, form }) => {
            const id = `${shownTense}-${num}-${person}`;
            const isFlipped = flipped.has(id);
            const info = PERSONS[key];
            return (
              <button
                key={id}
                onClick={() =>
                  setFlipped((prev) => {
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id); else next.add(id);
                    return next;
                  })
                }
                style={{
                  minHeight: '150px', borderRadius: '12px', padding: '0.9rem',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  gap: '0.3rem', textAlign: 'center',
                  border: `2px solid ${isFlipped ? '#10b981' : 'var(--pk-primary)'}`,
                  background: isFlipped ? 'rgba(16,185,129,0.08)' : 'var(--pk-surface)',
                  transition: 'border-color 0.25s, background 0.25s',
                }}
              >
                {isFlipped ? (
                  <>
                    <ArabicText size="1.7rem" color="#10b981" block>{form.ar}</ArabicText>
                    <span style={{ fontSize: '0.75rem', color: 'var(--pk-text-secondary)', marginTop: '0.3rem' }}>
                      {form.fr}
                    </span>
                  </>
                ) : (
                  <>
                    <span style={{ fontSize: '0.7rem', color: 'var(--pk-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {NUMBER_LABEL[num]}
                    </span>
                    <ArabicText size="1.4rem" color="var(--pk-primary)" noRoman>{info?.pronoun ?? '?'}</ArabicText>
                    <span style={{ fontSize: '0.78rem', color: 'var(--pk-text-secondary)' }}>
                      {info?.phonetic} — {info?.translation}
                    </span>
                    <span style={{ fontSize: '0.68rem', color: 'var(--pk-text-secondary)', opacity: 0.6, marginTop: '0.3rem' }}>
                      cliquer pour révéler
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {/* Navigation */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.7rem', marginTop: '2rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => { setCardIndex((cardIndex - 1 + deck.length) % deck.length); setFlipped(new Set()); }}
            className="action-btn"
            style={{ width: 'auto', padding: '0.9rem 1.4rem', borderRadius: '10px' }}
          >
            <ChevronLeft size={18} /> Précédent
          </button>
          <button
            onClick={() => setFlipped(flipped.size ? new Set() : new Set(cells.map((c) => `${shownTense}-${c.num}-${c.person}`)))}
            className="action-btn"
            style={{ width: 'auto', padding: '0.9rem 1.2rem', borderRadius: '10px' }}
            title={flipped.size ? 'Tout masquer' : 'Tout révéler'}
          >
            <RotateCcw size={18} /> {flipped.size ? 'Masquer' : 'Tout révéler'}
          </button>
          <button
            onClick={() => { setCardIndex((cardIndex + 1) % deck.length); setFlipped(new Set()); }}
            className="bg-gradient-primary"
            style={{ padding: '0.9rem 1.4rem', borderRadius: '10px', color: 'white', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            Suivant <ChevronRight size={18} />
          </button>
        </div>
      </div>
    );
  }

  /* ═══ Quiz ═══════════════════════════════════════════════════════════ */
  if (mode === 'quiz' && question) {
    const total = LEVELS[difficulty].questions;
    const info = PERSONS[question.key];
    const tenseInfo = TENSES[question.tense];
    const correct = picked === question.answer;

    return (
      <div className="animate-fade-in" style={{ maxWidth: '700px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button onClick={() => setMode('menu')} className="action-btn" style={{ borderRadius: '50%', width: '40px', height: '40px', justifyContent: 'center', flexShrink: 0 }}>
            <ArrowLeft size={20} />
          </button>
          <h1 style={{ margin: 0, fontSize: '1.3rem' }}>Quiz — {LEVELS[difficulty].label}</h1>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
            <span style={{ color: 'var(--pk-text-secondary)' }}>Question {step} / {total}</span>
            <span style={{ fontWeight: 600, color: LEVELS[difficulty].color }}>Score {score}</span>
          </div>
          <div className="progress-track" style={{ height: '6px' }}>
            <div className="progress-fill" style={{ width: `${(step / total) * 100}%`, background: LEVELS[difficulty].color }} />
          </div>
        </div>

        {/* Énoncé */}
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ textAlign: 'center', padding: '1.2rem', background: 'var(--pk-surface-solid)', borderRadius: '12px', marginBottom: '1.2rem' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--pk-text-secondary)', marginBottom: '0.3rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Verbe à conjuguer
            </div>
            <ArabicText size="2.6rem" color="var(--pk-primary)" block>{question.verb.arabic}</ArabicText>
            <div className="row" style={{ justifyContent: 'center', marginTop: '0.4rem' }}>
              <SpeakButton text={question.verb.arabic} size="sm" label={question.verb.translation} />
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '0.4rem' }}>{question.verb.translation}</div>
          </div>

          <div
            style={{
              padding: '1.2rem', borderRadius: '12px', textAlign: 'center',
              border: `2px solid ${LEVELS[difficulty].color}`,
              background: `${LEVELS[difficulty].color}14`,
            }}
          >
            <div style={{ fontSize: '1.05rem', marginBottom: '0.8rem' }}>
              {tenseInfo.emoji} Conjuguez au <strong>{tenseInfo.label.toLowerCase()}</strong>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
              <ArabicText size="1.5rem" color="var(--pk-primary)">{info?.pronoun ?? ''}</ArabicText>
              <span style={{ color: 'var(--pk-text-secondary)' }}>→ « {info?.translation} »</span>
            </div>
          </div>
        </div>

        {/* Propositions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          {question.options.map((option) => {
            const state = picked === null
              ? 'idle'
              : option === question.answer
                ? 'right'
                : option === picked ? 'wrong' : 'idle';
            return (
              <button
                key={option}
                disabled={picked !== null}
                onClick={() => answer(option)}
                style={{
                  padding: '1.1rem', borderRadius: '12px', textAlign: 'center',
                  border: state === 'right' ? '2px solid #10b981'
                    : state === 'wrong' ? '2px solid #ef4444'
                      : '1px solid var(--pk-border)',
                  background: state === 'right' ? 'rgba(16,185,129,0.12)'
                    : state === 'wrong' ? 'rgba(239,68,68,0.12)'
                      : 'var(--pk-surface-solid)',
                  opacity: picked !== null && state === 'idle' ? 0.5 : 1,
                  transition: 'all 0.15s',
                }}
              >
                <ArabicText size="1.9rem" block>{option}</ArabicText>
              </button>
            );
          })}
        </div>

        {/* Correction */}
        {picked !== null && (
          <div
            className="animate-fade-in"
            style={{
              padding: '1.2rem', borderRadius: '12px',
              background: correct ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
              border: `1px solid ${correct ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)'}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.7rem' }}>
              {correct ? <CheckCircle size={20} color="#10b981" /> : <XCircle size={20} color="#ef4444" />}
              <strong style={{ color: correct ? '#10b981' : '#ef4444' }}>
                {correct ? 'Correct' : 'Pas la bonne forme'}
              </strong>
            </div>
            <div style={{ color: 'var(--pk-text-secondary)', fontSize: '0.95rem', lineHeight: 1.7 }}>
              <ArabicText size="1.4rem">{question.answer}</ArabicText>
              {' — '}
              {flatten(question.verb, question.tense).find((c) => c.form.ar === question.answer)?.form.fr}
            </div>
          </div>
        )}

        {picked !== null && (
          <button
            onClick={nextQuestion}
            className="bg-gradient-primary"
            style={{ padding: '1rem', borderRadius: '12px', color: 'white', fontWeight: 'bold', fontSize: '1.05rem' }}
          >
            {step < total ? 'Question suivante →' : 'Voir mon résultat'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={{ textAlign: 'center', marginTop: '4rem', color: 'var(--pk-text-secondary)' }}>
      Aucun verbe disponible pour ce niveau.{' '}
      <button onClick={() => setMode('menu')} style={{ color: 'var(--pk-primary)', textDecoration: 'underline' }}>
        Retour au menu
      </button>
    </div>
  );
};

/* ─── Briques ──────────────────────────────────────────────────────────── */

const Chip = ({ children }: { children: React.ReactNode }) => (
  <span
    style={{
      background: 'var(--pk-surface-solid)', padding: '0.3rem 0.8rem', borderRadius: '15px',
      fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
      border: '1px solid var(--pk-border)',
    }}
  >
    {children}
  </span>
);

const ModeCard = ({
  icon, title, description, onPick, showCount,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onPick: (level: Difficulty) => void;
  showCount?: boolean;
}) => (
  <div className="glass-panel" style={{ padding: '1.8rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
      {icon}
      <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{title}</h2>
    </div>
    <p style={{ color: 'var(--pk-text-secondary)', lineHeight: 1.6, fontSize: '0.92rem', flex: 1 }}>{description}</p>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      {(Object.keys(LEVELS) as Difficulty[]).map((level) => (
        <button
          key={level}
          onClick={() => onPick(level)}
          className="hover-lift"
          style={{
            padding: '0.8rem 1rem', borderRadius: '8px', fontWeight: 'bold',
            border: `1px solid ${LEVELS[level].color}`,
            background: `${LEVELS[level].color}20`,
            color: LEVELS[level].color,
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}
        >
          <span>{LEVELS[level].label}</span>
          <span style={{ fontSize: '0.78rem', opacity: 0.85 }}>
            {showCount ? `${LEVELS[level].questions} questions` : `${verbsFor(level).length} verbes`}
          </span>
        </button>
      ))}
    </div>
  </div>
);

export default Conjugaison;
