import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { ArabicText, MixedText } from '../components/ArabicText';
import SpeakButton from '../components/SpeakButton';
import { ExerciseRunner } from '../components/ExerciseRunner';
import { VowelContext } from '../components/vowels';
import { PERSON_INFO, TENSE_INFO, VERBS, describeVerb } from '../data/verbs';
import type { Verb } from '../data/verbs';
import { LEVELS } from '../types/lesson';
import type { Exercise, Level } from '../types/lesson';
import { conjugate } from '../utils/conjugate';
import type { Tense } from '../utils/conjugate';
import { stripTashkeel, transliterateArabic } from '../utils/arabic';
import { currentLevel } from '../utils/path';
import { buildReviewQueue, dueCount } from '../utils/progress';
import { shuffled } from '../utils/shuffle';
import './Conjugaison.css';

const TENSES = Object.keys(TENSE_INFO) as Tense[];

const Conjugaison = () => {
  const [view, setView] = useState<'tables' | 'train'>('tables');
  return (
    <VowelContext.Provider value="always">
      <div className="animate-fade-in conj">
        <header className="page-head">
          <div>
            <h1 className="page-head__title">Conjugaison</h1>
            <p className="page-head__sub">
              {VERBS.length} verbes courants, avec leurs deux négations&nbsp;: لَمْ pour le passé, لَنْ pour le futur.
            </p>
          </div>
          <div className="segmented" role="tablist" aria-label="Affichage">
            <button role="tab" aria-selected={view === 'tables'} onClick={() => setView('tables')}>Tableaux</button>
            <button role="tab" aria-selected={view === 'train'} onClick={() => setView('train')}>S’entraîner</button>
          </div>
        </header>
        {view === 'tables' ? <Tables /> : <Training />}
      </div>
    </VowelContext.Provider>
  );
};

/* ─── Tableaux ─────────────────────────────────────────────────────────── */

const plain = (s: string) => stripTashkeel(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[أإآ]/g, 'ا');

const Tables = () => {
  const { progress } = useAppContext();
  const [level, setLevel] = useState<Level>(() => currentLevel(progress));
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const q = plain(query.trim());
  const list = q
    ? VERBS.filter((v) => [v.past, v.present, v.french.infinitive].some((s) => plain(s).includes(q)))
    : VERBS.filter((v) => v.level === level);
  const verb = list.find((v) => v.id === selected) ?? list[0];

  return (
    <div className="conj__layout">
      <aside className="conj__index">
        <label className="search">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Chercher un verbe</span>
          <input className="field" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chercher un verbe" />
        </label>
        {!q && (
          <div className="segmented" role="tablist" aria-label="Niveau">
            {LEVELS.map((lv) => (
              <button key={lv} role="tab" aria-selected={lv === level} onClick={() => { setLevel(lv); setSelected(null); }}>{lv}</button>
            ))}
          </div>
        )}
        <ul>
          {list.map((v) => (
            <li key={v.id}>
              <button type="button" aria-pressed={v.id === verb?.id} className={v.id === verb?.id ? 'is-on' : ''} onClick={() => setSelected(v.id)}>
                <span>{v.french.infinitive}</span>
                <ArabicText size="1.2rem" noRoman>{v.past}</ArabicText>
              </button>
            </li>
          ))}
        </ul>
        {!list.length && <p className="muted">Aucun verbe ne correspond.</p>}
      </aside>
      {verb && <VerbSheet key={verb.id} verb={verb} />}
    </div>
  );
};

/** « il a écrit », « il n'écrira pas »… : le sens du temps affiché. */
const gloss = ({ french }: Verb, tense: Tense): string => {
  const vowel = (s: string) => /^[aeiouyhéèêâîïô]/i.test(s);
  const no = (s: string) => (vowel(s) ? `n’${s}` : `ne ${s}`);
  switch (tense) {
    case 'past': return `il ${french.past}`;
    case 'present': return `il ${french.present}`;
    case 'future': return `il ${french.future}`;
    case 'command': return `${french.command}\u202F!`;
    case 'notFuture': return `il ${no(french.future)} pas`;
    case 'notPast': {
      // « il s'est levé » → « il ne s'est pas levé » : la négation entoure l'auxiliaire.
      const [first, ...rest] = french.past.split(' ');
      return `il ${no(first)} pas ${rest.join(' ')}`.trim();
    }
  }
};

const VerbSheet = ({ verb }: { verb: Verb }) => {
  const { showRomanization } = useAppContext();
  const [tense, setTense] = useState<Tense>('past');
  const [hidden, setHidden] = useState(false);
  const [shown, setShown] = useState<Set<string>>(new Set());
  const tenses = TENSES.filter((t) => t !== 'command' || verb.imperative !== 'none');
  const cells = conjugate(verb, tense);
  const groups = (['Singulier', 'Pluriel', 'Duel'] as const)
    .map((name) => ({ name, rows: cells.filter((c) => PERSON_INFO[c.person].group === name) }))
    .filter((g) => g.rows.length);

  const reveal = (id: string) => setShown((s) => new Set(s).add(id));
  const pick = (t: Tense) => { setTense(t); setShown(new Set()); };

  return (
    <article className="verb">
      <header className="verb__head">
        <div className="verb__title">
          <ArabicText size="2.6rem" noRoman>{verb.past}</ArabicText>
          <SpeakButton text={verb.past} withSlow label={verb.french.infinitive} />
        </div>
        <h2>{verb.french.infinitive}</h2>
        <p className="muted">
          <MixedText>{`${describeVerb(verb)}. Racine ${verb.root.join(' ')}. Au présent\u00A0: ${verb.present}.`}</MixedText>
        </p>
        {verb.note && <p className="verb__note"><MixedText>{verb.note}</MixedText></p>}
      </header>

      <nav className="chips" role="tablist" aria-label="Temps">
        {tenses.map((t) => (
          <button key={t} role="tab" className="chip" aria-selected={t === tense} aria-pressed={t === tense} onClick={() => pick(t)}>{TENSE_INFO[t].label}</button>
        ))}
      </nav>

      <p className="verb__rule">
        <strong>{gloss(verb, tense)}</strong>
        <span><MixedText>{TENSE_INFO[tense].rule}</MixedText></span>
      </p>

      <table className="verb__table">
        <caption className="sr-only">{verb.french.infinitive}, {TENSE_INFO[tense].label.toLowerCase()}</caption>
        {groups.map(({ name, rows }) => (
          <tbody key={name}>
            <tr><th colSpan={3} scope="rowgroup">{name}</th></tr>
            {rows.map(({ person, form }) => {
              const covered = hidden && !shown.has(person);
              return (
                <tr key={person}>
                  <td>{PERSON_INFO[person].french}</td>
                  <td><ArabicText size="1.2rem" noRoman>{PERSON_INFO[person].arabic}</ArabicText></td>
                  <td>
                    {covered ? (
                      <button type="button" className="ex-link" onClick={() => reveal(person)}>voir</button>
                    ) : (
                      <>
                        <ArabicText size="1.45rem" noRoman>{form}</ArabicText>
                        {showRomanization && <span className="roman-text">{transliterateArabic(form)}</span>}
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>

      <label className="switch">
        <input type="checkbox" checked={hidden} onChange={(e) => { setHidden(e.target.checked); setShown(new Set()); }} />
        <span>Cacher les formes<small>Récitez, puis touchez «&nbsp;voir&nbsp;» pour vérifier.</small></span>
      </label>
    </article>
  );
};

/* ─── Entraînement ─────────────────────────────────────────────────────── */

const QUESTIONS = 10;

/** Temps abordés à chaque niveau du cours. */
const TENSES_BY_LEVEL: Record<Level, Tense[]> = {
  A1: ['present'],
  A2: ['past', 'present', 'future', 'command'],
  B1: ['past', 'present', 'notPast', 'notFuture', 'command'],
};

function makeQuestion(verb: Verb, tense: Tense, writing: boolean, seed: number): Exercise {
  const cells = shuffled(conjugate(verb, tense).filter((c) => PERSON_INFO[c.person].group !== 'Duel'), seed);
  const [target, ...others] = cells;
  const { arabic, french } = PERSON_INFO[target.person];
  const question = `**${TENSE_INFO[tense].label}** du verbe ${verb.past}, «\u00A0${verb.french.infinitive}\u00A0», avec ${arabic}, «\u00A0${french}\u00A0»`;
  const explanation = TENSE_INFO[tense].rule;
  if (writing) {
    return { type: 'transform', question: 'Écrivez la forme demandée.', instruction: `${TENSE_INFO[tense].label}, avec «\u00A0${french}\u00A0» (${arabic})`, source: verb.past, meaning: verb.french.infinitive, answer: target.form, explanation };
  }
  const wrong = [...new Set(others.map((c) => c.form))].filter((f) => f !== target.form).slice(0, 3);
  return { type: 'qcm', question, options: [target.form, ...wrong], answer: target.form, explanation };
}

const Training = () => {
  const { progress, review, submitQuiz } = useAppContext();
  const [level, setLevel] = useState<Level>(() => currentLevel(progress));
  const [tenses, setTenses] = useState<Tense[]>(() => TENSES_BY_LEVEL[currentLevel(progress)]);
  const [writing, setWriting] = useState(false);
  const [run, setRun] = useState<{ key: number; verbs: Verb[]; exercises: Exercise[] } | null>(null);
  const [score, setScore] = useState<number | null>(null);

  // Un élève de B1 révise aussi les verbes des niveaux précédents.
  const pool = useMemo(() => VERBS.filter((v) => LEVELS.indexOf(v.level) <= LEVELS.indexOf(level)), [level]);
  const due = dueCount(progress, 'verb', pool.map((v) => v.id));

  const start = () => {
    const seed = Math.floor(Math.random() * 1e6);
    const first = buildReviewQueue(progress, 'verb', pool, 0).slice(0, QUESTIONS);
    const rest = shuffled(pool.filter((v) => !first.includes(v)), seed);
    const verbs = [...first, ...rest].slice(0, QUESTIONS);
    const exercises = verbs.map((v, i) => {
      const usable = tenses.filter((t) => t !== 'command' || v.imperative !== 'none');
      const tense = usable.length ? usable[(seed + i) % usable.length] : 'present';
      return makeQuestion(v, tense, writing, seed + i);
    });
    setScore(null);
    setRun({ key: seed, verbs, exercises });
  };

  const toggle = (t: Tense) =>
    setTenses((list) => (list.includes(t) ? (list.length > 1 ? list.filter((x) => x !== t) : list) : [...list, t]));

  if (run && score === null) {
    return (
      <div className="panel">
        <ExerciseRunner
          key={run.key}
          exercises={run.exercises}
          attemptKey={run.key % 1000}
          onAnswered={(i, correct) => review('verb', run.verbs[i].id, correct)}
          onFinish={(s) => {
            setScore(s);
            submitQuiz({ kind: 'conjugaison', level, score: s, total: run.exercises.length });
          }}
          onQuit={() => setRun(null)}
        />
      </div>
    );
  }

  return (
    <section className="panel conj__setup">
      <h2>{score === null ? 'Dix questions' : `${score} sur ${run!.exercises.length}`}</h2>
      <p className="muted">
        {score !== null
          ? 'Les verbes manqués reviendront en premier à la prochaine série.'
          : due > 0
            ? `${due} verbe${due > 1 ? 's' : ''} à revoir aujourd’hui\u00A0: ${due > 1 ? 'ils passent' : 'il passe'} en premier.`
            : 'Choisissez un niveau et les temps à travailler.'}
      </p>
      <div className="segmented" role="tablist" aria-label="Niveau">
        {LEVELS.map((lv) => (
          <button key={lv} role="tab" aria-selected={lv === level} onClick={() => { setLevel(lv); setTenses(TENSES_BY_LEVEL[lv]); }}>{lv}</button>
        ))}
      </div>
      <div className="chips" role="group" aria-label="Temps à travailler">
        {TENSES.map((t) => (
          <button key={t} type="button" className="chip" aria-pressed={tenses.includes(t)} onClick={() => toggle(t)}>{TENSE_INFO[t].label}</button>
        ))}
      </div>
      <label className="switch">
        <input type="checkbox" checked={writing} onChange={(e) => setWriting(e.target.checked)} />
        <span>Écrire les réponses<small>Au lieu de choisir parmi quatre formes.</small></span>
      </label>
      <button type="button" className="btn btn--primary btn--lg" onClick={start}>{score === null ? 'Commencer' : 'Nouvelle série'}</button>
    </section>
  );
};

export default Conjugaison;
