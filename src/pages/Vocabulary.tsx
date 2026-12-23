import { useMemo, useState } from 'react';
import { Check, ChevronLeft, Search } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { ArabicText, MixedText } from '../components/ArabicText';
import SpeakButton from '../components/SpeakButton';
import { Glyph } from '../components/glyphNames';
import { ExerciseRunner } from '../components/ExerciseRunner';
import { FlashcardSession } from '../components/FlashcardSession';
import vocabulary from '../data/vocabulary.json';
import expressions from '../data/expressions.json';
import synonyms from '../data/synonyms.json';
import { THEMES, themeOf } from '../data/themes';
import { LEVELS } from '../types/lesson';
import type { Exercise, Level } from '../types/lesson';
import type { Word } from '../types/word';
import { stripTashkeel } from '../utils/arabic';
import { currentLevel } from '../utils/path';
import { buildReviewQueue, dueCount, masteryBreakdown, MAX_BOX, srsKey } from '../utils/progress';
import './Vocabulary.css';

/* ──────────────────────────────────────────────────────────────────────────
   Vocabulaire.

   Trois gestes : réviser (reconnaître), écrire (produire), parcourir
   (chercher). Le niveau proposé est celui où l'élève en est dans le cours.
────────────────────────────────────────────────────────────────────────── */

const words = vocabulary as Word[];
const NEW_PER_SESSION = 10;
const WRITE_PER_SESSION = 8;

type Tab = 'review' | 'write' | 'browse' | 'expressions' | 'nuances';

const TABS: { id: Tab; label: string }[] = [
  { id: 'review', label: 'Réviser' },
  { id: 'write', label: 'Écrire' },
  { id: 'browse', label: 'Parcourir' },
  { id: 'expressions', label: 'Expressions' },
  { id: 'nuances', label: 'Nuances' },
];

const Vocabulary = () => {
  const [tab, setTab] = useState<Tab>('review');
  return (
    <div className="animate-fade-in vocab">
      <header className="page-head">
        <div>
          <h1 className="page-head__title">Vocabulaire</h1>
          <p className="page-head__sub">
            {words.length.toLocaleString('fr-FR')} mots classés par niveau, avec le pluriel des noms et le présent des verbes.
          </p>
        </div>
      </header>

      <nav className="tabbar" role="tablist" aria-label="Sections du vocabulaire">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`tabbar__tab ${tab === t.id ? 'is-active' : ''}`}>
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'review' && <ReviewTab />}
      {tab === 'write' && <WriteTab />}
      {tab === 'browse' && <BrowseTab />}
      {tab === 'expressions' && <ExpressionsTab />}
      {tab === 'nuances' && <NuancesTab />}
    </div>
  );
};

/* ─── Choix du niveau et du thème, commun à trois onglets ─────────────── */

type Scope = { level: Level; theme: string };

const inScope = ({ level, theme }: Scope) =>
  words.filter((w) => w.level === level && (theme === 'tous' || w.category === theme));

const ScopePicker = ({ scope, onChange }: { scope: Scope; onChange: (s: Scope) => void }) => {
  const available = THEMES.filter((t) => words.some((w) => w.level === scope.level && w.category === t.id));
  return (
    <div className="scope">
      <div className="segmented" role="tablist" aria-label="Niveau">
        {LEVELS.map((lv) => (
          <button key={lv} role="tab" aria-selected={scope.level === lv} onClick={() => onChange({ level: lv, theme: 'tous' })}>{lv}</button>
        ))}
      </div>
      <label className="scope__theme">
        <span className="sr-only">Thème</span>
        <select className="field" value={scope.theme} onChange={(e) => onChange({ ...scope, theme: e.target.value })}>
          <option value="tous">Tous les thèmes</option>
          {available.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </label>
    </div>
  );
};

const useScope = () => {
  const { progress } = useAppContext();
  return useState<Scope>(() => ({ level: currentLevel(progress), theme: 'tous' }));
};

/* ─── Réviser ──────────────────────────────────────────────────────────── */

const ReviewTab = () => {
  const { progress } = useAppContext();
  const [scope, setScope] = useScope();
  const [reverse, setReverse] = useState(false);
  const [session, setSession] = useState<{ words: Word[]; key: number } | null>(null);

  const due = dueCount(progress, 'vocab', useMemo(() => words.map((w) => w.id), []));
  const pool = useMemo(() => inScope(scope), [scope]);
  const fresh = pool.filter((w) => !progress.srs[srsKey('vocab', w.id)]);

  const open = (list: Word[]) => setSession((s) => ({ words: list, key: (s?.key ?? 0) + 1 }));
  const startDue = () => open(buildReviewQueue(progress, 'vocab', words, 0).slice(0, 30));
  const startNew = () => open(fresh.slice(0, NEW_PER_SESSION));

  if (session) {
    return (
      <FlashcardSession
        key={session.key}
        words={session.words}
        reverse={reverse}
        onClose={() => setSession(null)}
        onAgain={fresh.length ? startNew : undefined}
      />
    );
  }

  return (
    <div className="vocab__start">
      <section className="panel vocab__due">
        <div>
          <h2>{due > 0 ? `${due} mot${due > 1 ? 's' : ''} à revoir aujourd’hui` : 'Rien à revoir aujourd’hui'}</h2>
          <p>
            Un mot retrouvé revient plus tard&nbsp;: après 1 jour, puis 3, 7 et 21.
            Un mot oublié revient dès le lendemain.
          </p>
        </div>
        {due > 0 && (
          <button type="button" className="btn btn--primary btn--lg" onClick={startDue}>
            Réviser {Math.min(due, 30)} mot{due > 1 ? 's' : ''}
          </button>
        )}
      </section>

      <section className="panel vocab__new">
        <h2>Apprendre de nouveaux mots</h2>
        <ScopePicker scope={scope} onChange={setScope} />
        <p>
          {fresh.length === 0
            ? 'Vous avez déjà rencontré tous les mots de cette sélection.'
            : `${fresh.length} mot${fresh.length > 1 ? 's' : ''} encore jamais vu${fresh.length > 1 ? 's' : ''} sur ${pool.length}.`}
        </p>
        <button type="button" className={`btn btn--lg ${due > 0 ? 'btn--soft' : 'btn--primary'}`} disabled={!fresh.length} onClick={startNew}>
          Découvrir {Math.min(NEW_PER_SESSION, fresh.length) || ''} mots
        </button>
      </section>

      <label className="switch">
        <input type="checkbox" checked={reverse} onChange={(e) => setReverse(e.target.checked)} />
        <span>
          Partir du français
          <small>Plus difficile&nbsp;: il faut retrouver le mot arabe.</small>
        </span>
      </label>
    </div>
  );
};

/* ─── Écrire ───────────────────────────────────────────────────────────── */

const MAX_TILES = 7;
const fitsTiles = (w: Word) => !w.arabic.includes(' ') && stripTashkeel(w.arabic).length <= MAX_TILES;

const toExercise = (word: Word, mode: 'build' | 'write'): Exercise => mode === 'build'
  ? { type: 'build', question: 'Reconstituez le mot à partir de ses lettres.', word: word.arabic, meaning: word.translation }
  : { type: 'write', question: 'Écrivez en arabe.', prompt: word.translation, answer: word.arabic };

const WriteTab = () => {
  const { progress, review } = useAppContext();
  const [scope, setScope] = useScope();
  const [mode, setMode] = useState<'build' | 'write'>('build');
  const [session, setSession] = useState<{ words: Word[]; key: number } | null>(null);
  const [score, setScore] = useState<number | null>(null);

  const pool = useMemo(() => inScope(scope).filter((w) => mode === 'write' || fitsTiles(w)), [scope, mode]);
  // Les mots déjà rencontrés d'abord : on n'écrit pas un mot qu'on n'a jamais vu.
  const seen = pool.filter((w) => progress.srs[srsKey('vocab', w.id)]);

  const start = () => {
    const known = buildReviewQueue(progress, 'vocab', seen, 0);
    const rest = seen.filter((w) => !known.includes(w));
    const others = pool.filter((w) => !seen.includes(w));
    setScore(null);
    setSession((s) => ({ words: [...known, ...rest, ...others].slice(0, WRITE_PER_SESSION), key: (s?.key ?? 0) + 1 }));
  };

  if (session && score === null) {
    return (
      <div className="panel">
        <ExerciseRunner
          key={session.key}
          exercises={session.words.map((w) => toExercise(w, mode))}
          attemptKey={session.key}
          onAnswered={(i, correct) => review('vocab', session.words[i].id, correct)}
          onFinish={(s) => setScore(s)}
          onQuit={() => setSession(null)}
        />
      </div>
    );
  }

  return (
    <section className="panel vocab__new">
      <h2>{score === null ? 'Écrire les mots' : `${score} mot${score > 1 ? 's' : ''} sur ${session!.words.length}`}</h2>
      <p>
        {score === null
          ? 'Reconnaître un mot ne suffit pas à l’écrire. Les voyelles sont facultatives, comme dans l’arabe de tous les jours.'
          : 'Les mots manqués reviendront demain dans vos révisions.'}
      </p>
      <div className="segmented" role="tablist" aria-label="Façon d’écrire">
        <button role="tab" aria-selected={mode === 'build'} onClick={() => setMode('build')}>Assembler les lettres</button>
        <button role="tab" aria-selected={mode === 'write'} onClick={() => setMode('write')}>Écrire au clavier</button>
      </div>
      <ScopePicker scope={scope} onChange={setScope} />
      <p>
        {seen.length
          ? `${seen.length} mot${seen.length > 1 ? 's' : ''} déjà rencontré${seen.length > 1 ? 's' : ''} dans cette sélection.`
          : 'Vous n’avez encore rencontré aucun mot de cette sélection\u00A0: mieux vaut commencer par «\u00A0Réviser\u00A0».'}
      </p>
      <button type="button" className="btn btn--primary btn--lg" onClick={start} disabled={!pool.length}>
        {score === null ? 'Commencer' : 'Nouvelle série'}
      </button>
    </section>
  );
};

/* ─── Parcourir ────────────────────────────────────────────────────────── */

const normalize = (s: string) =>
  stripTashkeel(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[أإآٱ]/g, 'ا').replace(/’/g, "'");

const WordRow = ({ word }: { word: Word }) => {
  const { progress, setKnown } = useAppContext();
  const box = progress.srs[srsKey('vocab', word.id)]?.box ?? 0;
  const known = box >= MAX_BOX;
  const extra = word.plural ?? word.present ?? word.feminine;
  return (
    <li className="word">
      <SpeakButton text={word.arabic} size="sm" label={word.translation} />
      <span className="word__ar"><ArabicText size="1.45rem">{word.arabic}</ArabicText></span>
      <span className="word__fr">{word.translation}</span>
      <span className="word__more">
        {extra && (
          <>
            <small>{word.plural ? 'pluriel' : word.present ? 'présent' : 'féminin'}</small>
            <ArabicText size="1.2rem" noRoman>{extra}</ArabicText>
          </>
        )}
      </span>
      <button
        type="button"
        className={`word__known ${known ? 'is-on' : ''}`}
        aria-pressed={known}
        title={known ? 'Retirer des mots connus' : 'Je connais déjà ce mot'}
        onClick={() => setKnown('vocab', word.id, !known)}
      >
        <Check size={16} />
      </button>
    </li>
  );
};

const BrowseTab = () => {
  const { progress } = useAppContext();
  const [level, setLevel] = useState<Level | 'tous'>('tous');
  const [theme, setTheme] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const visible = useMemo(() => words.filter((w) => level === 'tous' || w.level === level), [level]);
  const q = normalize(query.trim());
  const found = useMemo(
    () => (q.length < 2 ? [] : words.filter((w) =>
      [w.arabic, w.plural, w.present, w.translation].some((s) => s && normalize(s).includes(q)))),
    [q],
  );

  if (theme && q.length < 2) {
    const t = themeOf(theme);
    const list = visible.filter((w) => w.category === theme);
    return (
      <section>
        <button type="button" className="back" onClick={() => setTheme(null)}><ChevronLeft size={17} /> Tous les thèmes</button>
        <h2 className="vocab__title"><Glyph name={t.glyph} size={22} /> {t.label}</h2>
        <ul className="words">{list.map((w) => <WordRow key={w.id} word={w} />)}</ul>
      </section>
    );
  }

  return (
    <section className="vocab__browse">
      <div className="scope">
        <label className="search">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Chercher un mot</span>
          <input className="field" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chercher en français ou en arabe" />
        </label>
        <div className="segmented" role="tablist" aria-label="Niveau">
          {(['tous', ...LEVELS] as const).map((lv) => (
            <button key={lv} role="tab" aria-selected={level === lv} onClick={() => setLevel(lv)}>{lv === 'tous' ? 'Tous' : lv}</button>
          ))}
        </div>
      </div>

      {q.length >= 2 ? (
        found.length ? (
          <>
            <p className="muted">{found.length} résultat{found.length > 1 ? 's' : ''}{found.length > 60 ? ', dont voici les 60 premiers' : ''}</p>
            <ul className="words">{found.slice(0, 60).map((w) => <WordRow key={w.id} word={w} />)}</ul>
          </>
        ) : <p className="muted">Aucun mot ne correspond à «&nbsp;{query.trim()}&nbsp;».</p>
      ) : (
        <ul className="themes">
          {THEMES.map((t) => {
            const ids = visible.filter((w) => w.category === t.id).map((w) => w.id);
            if (!ids.length) return null;
            const { neuf } = masteryBreakdown(progress, 'vocab', ids);
            const met = ids.length - neuf;
            return (
              <li key={t.id}>
                <button type="button" className="theme" onClick={() => setTheme(t.id)}>
                  <Glyph name={t.glyph} size={24} />
                  <span className="theme__label">{t.label}</span>
                  <span className="theme__count tabular">{met ? `${met} / ${ids.length}` : ids.length}</span>
                  <span className="theme__bar" aria-hidden="true"><i style={{ width: `${(met / ids.length) * 100}%` }} /></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

/* ─── Expressions ──────────────────────────────────────────────────────── */

const EXPRESSION_GROUPS = ['Politesse', 'Au quotidien', 'Vœux', 'Foi', 'Proverbes'];

const ExpressionsTab = () => {
  const [group, setGroup] = useState(EXPRESSION_GROUPS[0]);
  return (
    <section className="vocab__browse">
      <div className="chips" role="tablist" aria-label="Famille d’expressions">
        {EXPRESSION_GROUPS.map((g) => (
          <button key={g} role="tab" className="chip" aria-pressed={g === group} aria-selected={g === group} onClick={() => setGroup(g)}>{g}</button>
        ))}
      </div>
      <ul className="expressions">
        {expressions.filter((e) => e.category === group).map((e) => (
          <li key={e.id} className="panel">
            <div className="expression__head">
              <SpeakButton text={e.arabic} size="sm" label={e.translation} />
              <ArabicText size="1.7rem">{e.arabic}</ArabicText>
            </div>
            <strong>{e.translation}</strong>
            <p><MixedText>{e.context}</MixedText></p>
            <blockquote>
              <ArabicText size="1.3rem">{e.example}</ArabicText>
              <span>{e.exampleTranslation}</span>
            </blockquote>
          </li>
        ))}
      </ul>
    </section>
  );
};

/* ─── Nuances ──────────────────────────────────────────────────────────── */

const NuancesTab = () => (
  <section className="vocab__browse">
    <p className="muted">
      Là où le français a un mot, l’arabe en a souvent plusieurs. Le premier est
      le terme courant&#8239;; les suivants précisent l’intensité ou le registre.
    </p>
    <ul className="nuances">
      {synonyms.map((group) => (
        <li key={group.id} className="panel">
          <h3>{group.theme}</h3>
          <dl>
            {group.words.map((w) => (
              <div key={w.arabic}>
                <dt><ArabicText size="1.45rem">{w.arabic}</ArabicText></dt>
                <dd>{w.nuance}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  </section>
);

export default Vocabulary;
