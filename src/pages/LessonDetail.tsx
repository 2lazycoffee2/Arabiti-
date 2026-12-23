import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, GraduationCap } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { ExerciseRunner, ExerciseResult } from '../components/ExerciseRunner';
import LessonBody from '../components/LessonBody';
import { LESSONS, lessonRef, loadLessons, loadedLessons } from '../data/course';
import type { LessonRef } from '../data/course';
import type { Exercise, Lesson } from '../types/lesson';
import { useFocusMode } from '../utils/focusMode';
import LEXICON from '../data/lexicon.json';

/** Lit l'identifiant de l'URL, puis charge le niveau s'il ne l'est pas encore. */
const LessonDetail = () => {
  const { lessonId } = useParams();
  const ref = lessonRef(lessonId);

  if (!ref) {
    return (
      <div className="notice">
        <h1>Leçon introuvable</h1>
        <p>L’adresse vient peut-être d’une ancienne version du cours.</p>
        <Link to="/lessons" className="btn btn--primary">Voir toutes les leçons</Link>
      </div>
    );
  }
  // La clé remonte la vue à chaque leçon : onglet, série et résultat repartent de zéro.
  return <LessonLoader key={ref.id} lesson={ref} />;
};

const LessonLoader = ({ lesson }: { lesson: LessonRef }) => {
  const [lessons, setLessons] = useState<Lesson[] | undefined>(() => loadedLessons(lesson.level));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (lessons) return;
    let alive = true;
    loadLessons(lesson.level)
      .then((list) => { if (alive) setLessons(list); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [lesson.level, lessons]);

  const full = lessons?.find((l) => l.id === lesson.id);
  if (failed) {
    return (
      <div className="notice">
        <h1>La leçon n’a pas pu se charger</h1>
        <p>Vérifiez votre connexion, puis réessayez.</p>
        <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>Réessayer</button>
      </div>
    );
  }
  return full ? <LessonView lesson={full} info={lesson} /> : <div className="notice" aria-busy="true" />;
};

const LessonView = ({ lesson, info }: { lesson: Lesson; info: LessonRef }) => {
  const { isLessonCompleted, submitLesson, progress } = useAppContext();
  const [tab, setTab] = useState<'content' | 'exercises'>('content');
  /** Exercices en cours : la série complète, ou les seules erreurs. */
  const [queue, setQueue] = useState<Exercise[] | null>(null);
  const [partial, setPartial] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ score: number; total: number; wrong: Exercise[] } | null>(null);

  const index = LESSONS.findIndex((l) => l.id === lesson.id);
  const previous = LESSONS[index - 1];
  const following = LESSONS[index + 1];
  const endOfLevel = !following || following.level !== info.level;
  const best = progress.lessons[lesson.id];
  const written = lesson.exercises.length;

  // Prêt avant le premier appui sur « Commencer ».
  useEffect(() => { void import('../data/practice').then((m) => m.loadSeries(info.level)).catch(() => undefined); }, [info.level]);

  /** Compose une nouvelle série. Hors ligne, si le lexique n'a pas pu se
   *  charger, il reste les exercices rédigés de la leçon. */
  const startSeries = async () => {
    if (preparing) return;
    setPreparing(true);
    const items = await import('../data/practice')
      .then((m) => m.loadSeries(info.level))
      .then((draw) => draw(lesson.id, best?.attempts ?? 0, 1 + Math.floor(Math.random() * 1e6)))
      .catch(() => lesson.exercises);
    setPreparing(false);
    start(items, false);
  };

  const start = (items: Exercise[], onlyMistakes: boolean) => {
    setQueue(items);
    setPartial(onlyMistakes);
    setResult(null);
    setAttempt((a) => a + 1);
    setTab('exercises');
    window.scrollTo(0, 0);
  };

  const finish = (score: number, wrong: Exercise[]) => {
    const { length } = queue ?? [];
    setResult({ score, total: length, wrong });
    // Seule la série complète compte : rejouer ses erreurs ne valide rien.
    if (!partial) {
      submitLesson(lesson.id, score, length, (LEXICON.lessons as Record<string, string[]>)[lesson.id] ?? []);
    }
    window.scrollTo(0, 0);
  };

  /* Pendant une série, la page s'efface : il ne reste que la question. */
  const running = tab === 'exercises' && queue !== null && result === null;
  useFocusMode(running);

  const onward = endOfLevel ? (
    <Link to={`/examen/${info.level.toLowerCase()}`} className="btn btn--primary btn--lg">
      <GraduationCap size={19} /> Passer l’examen {info.level}
    </Link>
  ) : (
    <Link to={`/lessons/${following.id}`} className="btn btn--primary btn--lg">
      Leçon suivante <ArrowRight size={18} />
    </Link>
  );

  const head = running ? (
    <button type="button" className="back" onClick={() => setQueue(null)}>
      <ArrowLeft size={16} /> {lesson.title}
    </button>
  ) : (
    <>
      <header className="lesson-head">
        <Link to={`/lessons?niveau=${info.level}`} className="lesson-head__crumb">
          <ArrowLeft size={15} /> {info.level} · {info.unit.title}
        </Link>
        <h1 className="lesson-head__title">{lesson.title}</h1>
        <p className="lesson-head__desc">
          {lesson.description}
          {isLessonCompleted(lesson.id) && <span className="lesson-head__done"><Check size={15} /> Validée</span>}
        </p>
      </header>

      <div className="tabbar" role="tablist">
        <button role="tab" className={`tabbar__tab ${tab === 'content' ? 'is-active' : ''}`} aria-selected={tab === 'content'} onClick={() => setTab('content')}>
          Le cours
        </button>
        <button role="tab" className={`tabbar__tab ${tab === 'exercises' ? 'is-active' : ''}`} aria-selected={tab === 'exercises'} onClick={() => setTab('exercises')}>
          Les exercices
        </button>
      </div>
    </>
  );

  return (
    <article className="animate-fade-in lesson">
      {head}

      {tab === 'content' ? (
        <>
          <LessonBody markdown={lesson.content} />
          <div className="lesson-end">
            <p>La suite se joue dans les exercices&nbsp;: c’est en répondant qu’on retient.</p>
            <button type="button" className="btn btn--primary btn--lg" onClick={() => void startSeries()}>
              Faire les exercices <ArrowRight size={18} />
            </button>
          </div>
        </>
      ) : result ? (
        <ExerciseResult
          score={result.score}
          total={result.total}
          partial={partial}
          onRetryAll={() => void startSeries()}
          onRetryWrong={result.wrong.length ? () => start(result.wrong, true) : null}
        >
          {isLessonCompleted(lesson.id) ? onward : null}
        </ExerciseResult>
      ) : queue ? (
        <ExerciseRunner
          key={attempt}
          exercises={queue}
          texts={lesson.texts}
          attemptKey={attempt}
          onFinish={finish}
        />
      ) : (
        <div className="ex-result">
          <h2>{best ? 'Une nouvelle série' : 'Une douzaine de questions'}</h2>
          <p className="muted">
            {best
              ? `Des questions tirées au sort, mêlées à quelques-unes des ${written} du cours\u00A0: la série change à chaque fois. `
              : `Les ${written} questions du cours, puis quelques-unes tirées au sort. Chaque réponse est corrigée et expliquée aussitôt. `}
            Il faut 80&#8239;% de bonnes réponses pour valider la leçon.
            {best && ` Votre meilleur score\u00A0: ${best.bestScore} / ${best.total}.`}
          </p>
          <div className="ex-result__actions">
            <button type="button" className="btn btn--primary btn--lg" onClick={() => void startSeries()}>
              {best ? 'Recommencer' : 'Commencer'}
            </button>
          </div>
        </div>
      )}

      {!running && (
        <nav className="lesson-nav" aria-label="Autres leçons">
          {previous ? (
            <Link to={`/lessons/${previous.id}`}>
              <span>Précédente</span>
              <strong>{previous.title}</strong>
            </Link>
          ) : <span />}
          {following ? (
            <Link to={`/lessons/${following.id}`} className="lesson-nav__next">
              <span>Suivante</span>
              <strong>{following.title}</strong>
            </Link>
          ) : <span />}
        </nav>
      )}
    </article>
  );
};

export default LessonDetail;
