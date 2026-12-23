import { useParams, Link } from 'react-router-dom';
import { useState, useEffect, useMemo } from 'react';
import rawLessons from '../data/lessons.json';
import { useAppContext } from '../context/AppContext';
import { ArrowLeft, Award, ChevronLeft, ChevronRight, Dumbbell, BookOpen } from 'lucide-react';
import type { Lesson, Exercise } from '../types/lesson';
import { ExerciseRunner, ExerciseResult } from '../components/ExerciseRunner';
import LessonBody from '../components/LessonBody';
import type { ExerciseOutcome } from '../components/ExerciseRunner';

const lessonsData = rawLessons as Lesson[];

/**
 * Enveloppe qui lit l'identifiant de l'URL. La vue est remontée à chaque
 * changement de leçon grâce à la clé React : son état (onglet, série en
 * cours, résultat) repart de zéro sans effet de remise à zéro.
 */
const LessonDetail = () => {
  const { lessonId } = useParams();
  const lesson = lessonsData.find((l) => l.id === lessonId);

  if (!lesson) {
    return (
      <div style={{ textAlign: 'center', marginTop: '4rem' }}>
        Leçon introuvable. <Link to="/lessons" style={{ color: 'var(--pk-primary)' }}>Retour aux leçons</Link>
      </div>
    );
  }

  return <LessonView key={lesson.id} lesson={lesson} />;
};

const LessonView = ({ lesson }: { lesson: Lesson }) => {
  const lessonId = lesson.id;
  const { isLessonCompleted, submitLesson, progress } = useAppContext();

  const [activeTab, setActiveTab] = useState<'content' | 'exercises'>('content');
  /** Sous-ensemble d'exercices en cours (série complète ou erreurs seules). */
  const [queue, setQueue] = useState<Exercise[] | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ score: number; total: number; wrong: Exercise[] } | null>(null);

  const currentIndex = lessonsData.findIndex((l) => l.id === lessonId);
  const prevLesson = currentIndex > 0 ? lessonsData[currentIndex - 1] : null;
  const nextLesson =
    currentIndex >= 0 && currentIndex < lessonsData.length - 1 ? lessonsData[currentIndex + 1] : null;

  const exercises = useMemo(() => lesson.exercises ?? [], [lesson]);
  const isCompleted = isLessonCompleted(lessonId);
  const best = progress.lessons[lessonId];

  // Remonter en haut est une action sur le DOM, pas une mise à jour d'état.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [lessonId]);

  const startSeries = (items: Exercise[]) => {
    setQueue(items);
    setResult(null);
    setAttempt((a) => a + 1);
  };

  const handleFinish = (score: number, total: number, outcomes: ExerciseOutcome[]) => {
    const running = queue ?? exercises;
    const wrong = outcomes.filter((o) => !o.correct).map((o) => running[o.index]);
    setResult({ score, total, wrong });
    // Seule la série complète compte pour la progression : rejouer uniquement
    // ses erreurs ne doit pas permettre de valider une leçon à 100 %.
    if (lessonId && running.length === exercises.length) {
      submitLesson(lessonId, score, total);
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', maxWidth: '820px', margin: '0 auto' }}>

      {/* En-tête */}
      <header className="lesson-head">
        <Link to="/lessons" className="btn btn--ghost btn--icon" aria-label="Retour aux leçons">
          <ArrowLeft size={19} />
        </Link>
        <div className="lesson-head__text">
          <span className="lesson-head__crumb">{lesson.category}</span>
          <h1 className="lesson-head__title">
            {lesson.title.replace(/^Leçon\s*\d+\s*:\s*/, '')}
          </h1>
          <p className="lesson-head__desc">{lesson.description}</p>
        </div>
        {isCompleted && (
          <span className="lesson-head__badge">
            <Award size={15} /> Validée
          </span>
        )}
      </header>

      {/* Onglets */}
      <div className="lesson-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={activeTab === 'content'}
          onClick={() => setActiveTab('content')}
        >
          <BookOpen size={16} /> Apprentissage
        </button>
        {exercises.length > 0 && (
          <button
            role="tab"
            aria-selected={activeTab === 'exercises'}
            onClick={() => setActiveTab('exercises')}
          >
            <Dumbbell size={16} /> Exercices
            <span className="lesson-tabs__count">{exercises.length}</span>
          </button>
        )}
      </div>

      <div
        className="glass-panel lesson-panel"
        style={{ minHeight: '420px', padding: 'var(--sp-4)' }}
      >
        {activeTab === 'content' ? (
          <LessonBody markdown={lesson.content} />
        ) : result ? (
          <ExerciseResult
            score={result.score}
            total={result.total}
            onRetryAll={() => startSeries(exercises)}
            onRetryWrong={result.wrong.length ? () => startSeries(result.wrong) : null}
          >
            {nextLesson && (
              <Link
                to={`/lessons/${nextLesson.id}`}
                style={{ padding: '0.95rem', borderRadius: '12px', border: '1px solid var(--pk-border)', color: 'var(--pk-text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
              >
                Leçon suivante <ChevronRight size={18} />
              </Link>
            )}
          </ExerciseResult>
        ) : queue ? (
          <ExerciseRunner exercises={queue} attemptKey={attempt} onFinish={handleFinish} />
        ) : (
          <ExerciseIntro
            count={exercises.length}
            best={best ? { score: best.bestScore, total: best.total, attempts: best.attempts } : null}
            onStart={() => startSeries(exercises)}
          />
        )}
      </div>

      {/* Navigation entre leçons */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', paddingTop: '1.5rem', borderTop: '1px solid var(--pk-border)' }}>
        {prevLesson ? (
          <Link to={`/lessons/${prevLesson.id}`} className="action-btn" style={{ width: 'auto', padding: '0.75rem 1.2rem', borderRadius: '12px' }}>
            <ChevronLeft size={20} />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--pk-text-secondary)', textTransform: 'uppercase' }}>Précédent</span>
              <span style={{ fontWeight: 'bold' }}>{prevLesson.title.split(':')[0]}</span>
            </div>
          </Link>
        ) : <div />}

        {nextLesson ? (
          <Link to={`/lessons/${nextLesson.id}`} className="bg-gradient-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.2rem', borderRadius: '12px', color: 'white', fontWeight: 'bold' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <span style={{ fontSize: '0.7rem', opacity: 0.8, textTransform: 'uppercase' }}>Suivant</span>
              <span>{nextLesson.title.split(':')[0]}</span>
            </div>
            <ChevronRight size={20} />
          </Link>
        ) : <div />}
      </div>
    </div>
  );
};

/* ─── Écran d'accueil des exercices ────────────────────────────────────── */

const ExerciseIntro = ({
  count, best, onStart,
}: {
  count: number;
  best: { score: number; total: number; attempts: number } | null;
  onStart: () => void;
}) => (
  <div style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
    <div
      style={{
        width: '72px', height: '72px', borderRadius: '50%', margin: '0 auto 1.5rem',
        background: 'rgba(99,102,241,0.15)', color: 'var(--pk-primary)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Dumbbell size={32} />
    </div>
    <h2 style={{ fontSize: '1.6rem', marginBottom: '0.5rem' }}>{count} exercices</h2>
    <p style={{ color: 'var(--pk-text-secondary)', maxWidth: '420px', margin: '0 auto 1.5rem', lineHeight: 1.6 }}>
      Une question à la fois, avec la correction expliquée juste après.
      Il faut <strong>80 % de bonnes réponses</strong> pour valider la leçon.
    </p>
    {best && (
      <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
        Meilleur score : <strong style={{ color: 'var(--pk-text-primary)' }}>{best.score} / {best.total}</strong>
        {' · '}{best.attempts} tentative{best.attempts > 1 ? 's' : ''}
      </p>
    )}
    <button
      onClick={onStart}
      className="bg-gradient-primary"
      style={{ padding: '1rem 2.2rem', borderRadius: '50px', color: 'white', fontWeight: 'bold', fontSize: '1.05rem' }}
    >
      {best ? 'Refaire les exercices' : 'Commencer'}
    </button>
  </div>
);

export default LessonDetail;
