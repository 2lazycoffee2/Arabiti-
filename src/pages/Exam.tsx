import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ChevronRight, Clock, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { ArabicText } from '../components/ArabicText';
import { ExerciseCard } from '../components/exercises/ExerciseCard';
import { Correction } from '../components/exercises/Correction';
import { EXAM_FACTS, SECTIONS, loadExam } from '../data/exams';
import { LEVEL_INFO, isLevel, lessonRef } from '../data/course';
import type { LessonRef } from '../data/course';
import { LEVELS } from '../types/lesson';
import type { Answer, Level } from '../types/lesson';
import type { Exam } from '../types/exam';
import { DRAFT_KEY, MAX_PLAYS, PASS_SECTION, PASS_TOTAL, drawPaper, grade, nextSeed } from '../utils/exam';
import type { Draft, Report } from '../utils/exam';
import { useFocusMode } from '../utils/focusMode';
import { judge } from '../utils/judge';
import { safeGetJSON, safeRemoveItem, safeSetJSON } from '../utils/storage';
import './Exam.css';

/* ─── Choix du niveau ──────────────────────────────────────────────────── */

export const ExamList = () => {
  const { progress } = useAppContext();
  return (
    <div className="animate-fade-in exam-page">
      <header className="page-head">
        <div>
          <h1 className="page-head__title">Examens</h1>
          <p className="page-head__sub">
            Pour valider un niveau, ou pour savoir d’où partir. Commencez par
            celui que vous pensez réussir&#8239;; en cas d’échec, il indique les leçons à reprendre.
          </p>
        </div>
      </header>
      <ul className="exam-list">
        {LEVELS.map((level) => {
          const record = progress.exams[level];
          return (
            <li key={level}>
              <Link to={`/examen/${level.toLowerCase()}`}>
                <strong>{level}</strong>
                <span>
                  {LEVEL_INFO[level].goal}
                  <small>
                    {EXAM_FACTS[level].questions} questions, {EXAM_FACTS[level].minutes} minutes
                    {record && (record.passedAt ? ` · réussi avec ${record.best}\u202F%` : ` · meilleur résultat\u00A0: ${record.best}\u202F%`)}
                  </small>
                </span>
                {record?.passedAt ? <Check size={19} className="is-ok" aria-label="Réussi" /> : <ChevronRight size={19} aria-hidden="true" />}
              </Link>
            </li>
          );
        })}
      </ul>
      <ExamScope />
    </div>
  );
};

/** Ce que l'examen vaut, et ce qu'il ne vaut pas. */
const ExamScope = () => (
  <aside className="exam-scope">
    <p>
      Les épreuves suivent celles des examens officiels d’arabe&nbsp;: écoute, lecture,
      langue et écriture, notées séparément. L’expression orale n’est pas évaluée,
      faute d’interlocuteur, et l’examen ne délivre pas de diplôme. Pour une
      attestation reconnue, tournez-vous vers le{' '}
      <a href="https://www.imarabe.org/fr/certificat-international-maitrise-en-langue-arabe-cima" target="_blank" rel="noreferrer">CIMA</a> de
      l’Institut du monde arabe.
    </p>
  </aside>
);

/* ─── Page d'un examen ─────────────────────────────────────────────────── */

const ExamPage = () => {
  const { level: param = '' } = useParams();
  const level = param.toUpperCase();
  if (!isLevel(level)) {
    return (
      <div className="notice">
        <h1>Cet examen n’existe pas</h1>
        <Link to="/examen" className="btn btn--primary">Voir les examens</Link>
      </div>
    );
  }
  return <ExamLoader key={level} level={level} />;
};

const ExamLoader = ({ level }: { level: Level }) => {
  const [exam, setExam] = useState<Exam | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    loadExam(level)
      .then((e) => { if (alive) setExam(e); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [level]);

  if (failed) {
    return (
      <div className="notice">
        <h1>L’examen n’a pas pu se charger</h1>
        <p>Vérifiez votre connexion, puis réessayez.</p>
        <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>Réessayer</button>
      </div>
    );
  }
  return exam ? <ExamFlow exam={exam} /> : <div className="notice" aria-busy="true" />;
};

/** Reprend une copie laissée en plan, si c'est bien celle de ce niveau. */
const savedDraft = (level: Level): Draft | null => {
  const draft = safeGetJSON<Draft | null>(DRAFT_KEY, null);
  return draft?.level === level ? draft : null;
};

const ExamFlow = ({ exam }: { exam: Exam }) => {
  const { progress, submitExam } = useAppContext();
  const [draft, setDraft] = useState<Draft | null>(() => savedDraft(exam.level));
  const [done, setDone] = useState<{ report: Report; draft: Draft } | null>(null);

  const start = () => {
    const last = progress.exams[exam.level]?.attempts.at(-1)?.seed;
    setDone(null);
    setDraft({
      level: exam.level,
      seed: nextSeed(last),
      endsAt: Date.now() + exam.minutes * 60_000,
      index: 0,
      answers: {},
      plays: {},
    });
    window.scrollTo(0, 0);
  };

  useEffect(() => { if (draft) safeSetJSON(DRAFT_KEY, draft); }, [draft]);

  const finish = useCallback((final: Draft) => {
    const report = grade(drawPaper(exam, final.seed), final.answers);
    submitExam(exam.level, {
      score: report.score,
      passed: report.passed,
      seed: final.seed,
      sections: Object.fromEntries(report.sections.map((s) => [s.id, s.percent])),
    });
    safeRemoveItem(DRAFT_KEY);
    setDraft(null);
    setDone({ report, draft: final });
    window.scrollTo(0, 0);
  }, [exam, submitExam]);

  if (done) return <ExamResult exam={exam} report={done.report} draft={done.draft} onRetry={start} />;
  if (draft) {
    return (
      <ExamRunner
        exam={exam}
        draft={draft}
        onChange={setDraft}
        onFinish={finish}
        onQuit={() => { safeRemoveItem(DRAFT_KEY); setDraft(null); }}
      />
    );
  }
  return <ExamIntro exam={exam} onStart={start} />;
};

/* ─── Avant ────────────────────────────────────────────────────────────── */

const ExamIntro = ({ exam, onStart }: { exam: Exam; onStart: () => void }) => {
  const { progress } = useAppContext();
  const record = progress.exams[exam.level];
  return (
    <div className="animate-fade-in exam-page">
      <header>
        <Link to="/examen" className="lesson-head__crumb"><ArrowLeft size={15} /> Examens</Link>
        <h1 className="lesson-head__title">Examen {exam.level}</h1>
        <p className="lesson-head__desc">{LEVEL_INFO[exam.level].goal}</p>
      </header>
      <dl className="exam-facts">
        {exam.sections.map((s) => (
          <div key={s.id}>
            <dt>{SECTIONS[s.id].name}</dt>
            <dd>{s.slots.reduce((n, slot) => n + slot.variants[0].exercises.length, 0)} questions</dd>
          </div>
        ))}
      </dl>
      <ul className="exam-rules">
        <li>Vous avez {exam.minutes} minutes. Le chronomètre continue même si vous quittez la page.</li>
        <li>Chaque document audio s’écoute deux fois au plus&nbsp;: installez-vous au calme.</li>
        <li>Rien n’est corrigé avant la fin. Vous pouvez revenir sur vos réponses.</li>
        <li>Pour réussir&nbsp;: {PASS_TOTAL}&#8239;% au total, et au moins {PASS_SECTION}&#8239;% dans chaque épreuve.</li>
      </ul>
      {record && (
        <p className="muted">
          {record.passedAt ? 'Examen déjà réussi' : 'Pas encore réussi'}, meilleur résultat&nbsp;: {record.best}&#8239;%.
          La prochaine tentative portera sur d’autres questions.
        </p>
      )}
      <button type="button" className="btn btn--primary btn--lg exam-start" onClick={onStart}>
        Commencer l’examen <ArrowRight size={18} />
      </button>
      <ExamScope />
    </div>
  );
};

/* ─── Pendant ──────────────────────────────────────────────────────────── */

const formatTime = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const ExamRunner = ({
  exam, draft, onChange, onFinish, onQuit,
}: {
  exam: Exam;
  draft: Draft;
  onChange: (draft: Draft) => void;
  onFinish: (draft: Draft) => void;
  onQuit: () => void;
}) => {
  useFocusMode(true);
  const items = useMemo(() => drawPaper(exam, draft.seed), [exam, draft.seed]);
  const [left, setLeft] = useState(() => draft.endsAt - Date.now());
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const tick = () => {
      const remaining = draft.endsAt - Date.now();
      setLeft(remaining);
      if (remaining <= 0) onFinish(draft);
    };
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [draft, onFinish]);

  const { index } = draft;
  const item = items[index];
  const answered = (i: number) => draft.answers[i] !== undefined && draft.answers[i] !== null;
  const blank = items.flatMap((_, i) => (answered(i) ? [] : [i]));

  const goTo = (i: number) => {
    setClosing(false);
    onChange({ ...draft, index: i });
    window.scrollTo(0, 0);
  };
  const setAnswer = (answer: Answer | null) =>
    onChange({ ...draft, answers: { ...draft.answers, [index]: answer } });

  const bar = (
    <div className="exam-bar">
      <strong>{exam.level}</strong>
      <span>{closing ? 'Relecture' : SECTIONS[item.section].name}</span>
      <span className={`exam-bar__time tabular ${left < 5 * 60_000 ? 'is-short' : ''}`} role="timer">
        <Clock size={15} aria-hidden="true" /> {formatTime(left)}
      </span>
    </div>
  );

  if (closing) {
    return (
      <div className="exam-page">
        {bar}
        <section className="panel exam-close">
          <h1>{blank.length ? `${blank.length} question${blank.length > 1 ? 's' : ''} sans réponse` : 'Vous avez répondu à tout'}</h1>
          <p>
            {blank.length
              ? 'Une question laissée vide compte comme fausse. Touchez un numéro pour y revenir.'
              : 'Vous pouvez encore revoir vos réponses, ou rendre votre copie.'}
          </p>
          <QuestionMap items={items.length} current={-1} answered={answered} onGo={goTo} />
          <div className="exam-nav">
            <button type="button" className="btn btn--ghost btn--lg" onClick={() => goTo(items.length - 1)}>Relire</button>
            <button type="button" className="btn btn--primary btn--lg" onClick={() => onFinish(draft)}>Rendre ma copie</button>
          </div>
        </section>
      </div>
    );
  }

  const first = index === 0 || items[index - 1].section !== item.section;
  const last = index === items.length - 1;
  const used = draft.plays[index] ?? 0;

  return (
    <div className="exam-page">
      {bar}
      {first && <p className="exam-intro">{SECTIONS[item.section].intro}</p>}
      <p className="exam-count tabular">Question {index + 1} sur {items.length}</p>
      <ExerciseCard
        key={index}
        exercise={item.exercise}
        passage={item.passage}
        answer={draft.answers[index] ?? null}
        onAnswer={setAnswer}
        revealed={false}
        seed={draft.seed + index + 1}
        onSubmit={() => (last ? setClosing(true) : goTo(index + 1))}
        playLimit={{
          used,
          max: MAX_PLAYS,
          onPlay: () => onChange({ ...draft, plays: { ...draft.plays, [index]: used + 1 } }),
        }}
      />
      <div className="exam-nav">
        <button type="button" className="btn btn--ghost btn--lg" disabled={index === 0} onClick={() => goTo(index - 1)}>
          <ArrowLeft size={18} /> <span>Précédente</span>
        </button>
        <button type="button" className="btn btn--primary btn--lg" onClick={() => (last ? setClosing(true) : goTo(index + 1))}>
          <span>{last ? 'Terminer' : 'Suivante'}</span> <ArrowRight size={18} />
        </button>
      </div>
      <details className="exam-more">
        <summary>Toutes les questions</summary>
        <QuestionMap items={items.length} current={index} answered={answered} onGo={goTo} />
        <div className="exam-more__actions">
          <button type="button" className="ex-link" onClick={() => setClosing(true)}>Rendre ma copie maintenant</button>
          <button type="button" className="ex-link" onClick={onQuit}>Abandonner sans être noté</button>
        </div>
      </details>
    </div>
  );
};

const QuestionMap = ({
  items, current, answered, onGo,
}: {
  items: number;
  current: number;
  answered: (i: number) => boolean;
  onGo: (i: number) => void;
}) => (
  <ol className="exam-map">
    {Array.from({ length: items }, (_, i) => (
      <li key={i}>
        <button
          type="button"
          className={`${answered(i) ? 'is-answered' : ''} ${i === current ? 'is-current' : ''}`}
          aria-label={`Question ${i + 1}, ${answered(i) ? 'répondue' : 'sans réponse'}`}
          onClick={() => onGo(i)}
        >
          {i + 1}
        </button>
      </li>
    ))}
  </ol>
);

/* ─── Après ────────────────────────────────────────────────────────────── */

const ExamResult = ({
  exam, report, draft, onRetry,
}: {
  exam: Exam;
  report: Report;
  draft: Draft;
  onRetry: () => void;
}) => {
  const items = drawPaper(exam, draft.seed);
  const { score, passed, sections, missed } = report;
  const lessons = [...new Set(missed.map((i) => items[i].lesson))]
    .map(lessonRef).filter((l) => l !== undefined)
    .sort((a, b) => a.number - b.number);
  const next = LEVELS[LEVELS.indexOf(exam.level) + 1];
  /** Très en dessous : c'est sans doute le niveau précédent qu'il faut vérifier. */
  const lower = score < 40 ? LEVELS[LEVELS.indexOf(exam.level) - 1] : undefined;
  const weak = sections.filter((s) => s.percent < PASS_SECTION);

  return (
    <div className="animate-fade-in exam-page">
      <header className="exam-verdict">
        <p className="ex-result__score tabular">{score}<span>&#8239;%</span></p>
        <h1>{passed ? `Niveau ${exam.level} validé` : `Niveau ${exam.level} pas encore validé`}</h1>
        <p className="muted">
          {passed
            ? next ? `Vous pouvez passer au niveau ${next}.` : 'Vous êtes arrivé au bout du parcours.'
            : score >= PASS_TOTAL
              ? `La moyenne est bonne, mais ${weak.map((s) => SECTIONS[s.id].name.toLowerCase()).join(' et ')}\u00A0: il faut au moins ${PASS_SECTION}\u202F%.`
              : lower
                ? `Ce niveau est encore loin. L’examen ${lower} vous dira si les bases sont solides.`
                : score < 40
                ? `Le plus sûr est de reprendre le niveau ${exam.level} depuis le début.`
                : `Il faut ${PASS_TOTAL}\u202F% au total. Les leçons ci-dessous sont celles qui vous feront le plus progresser.`}
        </p>
      </header>

      <ul className="exam-scores">
        {sections.map((s) => (
          <li key={s.id} className={s.percent >= PASS_SECTION ? '' : 'is-weak'}>
            <span>{SECTIONS[s.id].name}</span>
            <span className="ex-run__bar"><i style={{ width: `${s.percent}%` }} /></span>
            <strong className="tabular">{s.right} / {s.total}</strong>
          </li>
        ))}
      </ul>

      <div className="exam-nav exam-nav--start">
        {passed && next && <Link to={`/lessons?niveau=${next}`} className="btn btn--primary btn--lg">Commencer le niveau {next}</Link>}
        {!passed && lower && <Link to={`/examen/${lower.toLowerCase()}`} className="btn btn--primary btn--lg">Passer l’examen {lower}</Link>}
        {!passed && !lower && <Link to={`/lessons?niveau=${exam.level}`} className="btn btn--primary btn--lg">Reprendre le niveau {exam.level}</Link>}
        <button type="button" className="btn btn--lg btn--ghost" onClick={onRetry}>
          Repasser avec d’autres questions
        </button>
      </div>

      {lessons.length > 0 && (
        <section>
          <h2>{lessons.length > 1 ? 'Les leçons à revoir' : 'La leçon à revoir'}</h2>
          <LessonLinks lessons={lessons.slice(0, 6)} />
          {lessons.length > 6 && (
            <details className="exam-more">
              <summary>{lessons.length - 6} autre{lessons.length > 7 ? 's' : ''}</summary>
              <LessonLinks lessons={lessons.slice(6)} />
            </details>
          )}
        </section>
      )}

      {missed.length > 0 && (
        <section>
          <h2>Vos erreurs, corrigées</h2>
          <div className="exam-errors">
            {missed.map((i) => (
              <details key={i}>
                <summary>
                  <X size={16} aria-hidden="true" />
                  <span>Question {i + 1}</span>
                  <small>{SECTIONS[items[i].section].name}</small>
                </summary>
                <ExerciseCard
                  exercise={items[i].exercise}
                  passage={items[i].passage}
                  answer={draft.answers[i] ?? null}
                  onAnswer={() => undefined}
                  revealed
                  seed={draft.seed + i + 1}
                />
                <Correction verdict={judge(items[i].exercise, draft.answers[i] ?? null)} explanation={items[i].exercise.explanation} />
              </details>
            ))}
          </div>
        </section>
      )}

      <section className="panel exam-free">
        <h2>Pour aller plus loin&nbsp;: écrire librement</h2>
        <p>{exam.free.prompt}</p>
        <p className="muted">
          Une machine ne peut pas noter un texte libre. Écrivez le vôtre sur papier,
          lisez-le à voix haute, puis comparez-le au modèle.
        </p>
        <details className="exam-more">
          <summary>Voir un modèle</summary>
          <p dir="rtl" className="exam-free__model"><ArabicText size="1.4rem">{exam.free.model}</ArabicText></p>
          <p className="muted">{exam.free.translation}</p>
        </details>
      </section>
    </div>
  );
};

const LessonLinks = ({ lessons }: { lessons: LessonRef[] }) => (
  <ul className="unit__list">
    {lessons.map((l) => (
      <li key={l.id}>
        <Link to={`/lessons/${l.id}`} className="lesson-row">
          <span className="lesson-row__num tabular">{l.number}</span>
          <span className="lesson-row__text"><strong>{l.title}</strong><span>{l.description}</span></span>
          <ChevronRight size={17} className="lesson-row__go" aria-hidden="true" />
        </Link>
      </li>
    ))}
  </ul>
);

export default ExamPage;
