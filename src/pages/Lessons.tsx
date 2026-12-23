import { Link } from 'react-router-dom';
import { useMemo, useState } from 'react';
import lessonsData from '../data/lessons.json';
import { useAppContext } from '../context/AppContext';
import { ChevronDown, ChevronUp, CheckCircle, Circle, RotateCcw, Lock } from 'lucide-react';
import { EXERCISE_LABEL, exerciseType } from '../types/lesson';
import type { Lesson } from '../types/lesson';
import './Lessons.css';

/* ──────────────────────────────────────────────────────────────────────────
   Parcours.

   Les cartes affichaient toutes le même bloc gris, sans indiquer où l'on en
   était ni ce que la leçon contenait. Elles montrent désormais le score, le
   nombre d'exercices et les types qu'on y rencontrera.
────────────────────────────────────────────────────────────────────────── */

const lessons = lessonsData as Lesson[];

const CATEGORIES = [
  { key: 'Débutant', title: 'Débutant', description: 'Lire, écrire, et les premières règles d’accord.' },
  { key: 'Intermédiaire', title: 'Intermédiaire', description: 'Annexion, nombres, conjugaison, négation, pluriels.' },
  { key: 'Conversation', title: 'Conversation', description: 'Le vocabulaire thématique du quotidien.' },
  { key: 'Avancé', title: 'Avancé', description: 'Relatives, passif, conditionnel, bilan.' },
];

/**
 * Numéro de leçon, extrait de l'identifiant, pour l'ordre d'affichage.
 *
 * Un identifiant hors convention renvoyait 0 et passait donc *devant* la
 * leçon 1 — c'est ainsi que les leçons d'écoute se sont retrouvées en tête
 * du parcours débutant. Un intrus se range maintenant en fin de liste, où
 * il se remarque, et `check:data` refuse le cas.
 */
const lessonNumber = (id: string) => {
  const n = id.match(/-l(\d+)$/)?.[1];
  return n ? Number(n) : Number.POSITIVE_INFINITY;
};

const Lessons = () => {
  const { completedLessons, progress } = useAppContext();
  const [open, setOpen] = useState<string[]>(['Débutant']);

  const toggle = (key: string) =>
    setOpen((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const byCategory = useMemo(() => {
    const map: Record<string, Lesson[]> = {};
    for (const cat of CATEGORIES) {
      map[cat.key] = lessons
        .filter((l) => l.category === cat.key)
        .sort((a, b) => lessonNumber(a.id) - lessonNumber(b.id));
    }
    return map;
  }, []);

  const totalDone = completedLessons.length;

  return (
    <div className="animate-fade-in stack stack--6" style={{ paddingBottom: 'var(--sp-7)' }}>
      <header className="page-head">
        <div>
          <h1 className="page-head__title text-gradient">Parcours d’apprentissage</h1>
          <p className="page-head__sub">
            {lessons.length} leçons, de l’alphabet au conditionnel · {totalDone} validée{totalDone > 1 ? 's' : ''}
          </p>
        </div>
      </header>

      <div className="stack stack--4">
        {CATEGORIES.map((cat) => {
          const list = byCategory[cat.key];
          if (!list.length) return null;

          const done = list.filter((l) => completedLessons.includes(l.id)).length;
          const isOpen = open.includes(cat.key);
          const pct = Math.round((done / list.length) * 100);
          const complete = done === list.length;

          return (
            <section key={cat.key} className="glass-panel level" aria-label={`Niveau ${cat.title}`}>
              <button
                className="level__head"
                onClick={() => toggle(cat.key)}
                aria-expanded={isOpen}
              >
                <div className="level__info">
                  <div className="level__title">
                    <h2>Niveau {cat.title}</h2>
                    {complete && <CheckCircle size={18} color="var(--c-ok)" />}
                  </div>
                  <p className="muted level__desc">{cat.description}</p>
                  <div className="level__meter">
                    <div className="progress-track" style={{ height: '6px' }}>
                      <div
                        className="progress-fill"
                        style={{ width: `${pct}%`, background: complete ? 'var(--c-ok)' : 'var(--pk-primary)' }}
                      />
                    </div>
                    <span className="muted tabular level__count">{done} / {list.length}</span>
                  </div>
                </div>
                {isOpen ? <ChevronUp size={22} /> : <ChevronDown size={22} />}
              </button>

              {isOpen && (
                <div className="animate-fade-in lesson-grid">
                  {list.map((lesson, i) => {
                    const isDone = completedLessons.includes(lesson.id);
                    const result = progress.lessons[lesson.id];
                    const tried = Boolean(result);
                    // Les types présents donnent une idée de l'effort demandé.
                    const kinds = [...new Set((lesson.exercises ?? []).map(exerciseType))];

                    return (
                      <Link
                        key={lesson.id}
                        to={`/lessons/${lesson.id}`}
                        className={`lesson-card ${isDone ? 'is-done' : tried ? 'is-started' : ''}`}
                      >
                        <div className="lesson-card__top">
                          <span className="lesson-card__num">{i + 1}</span>
                          <span className="lesson-card__state">
                            {isDone ? <CheckCircle size={17} color="var(--c-ok)" />
                              : tried ? <RotateCcw size={16} color="var(--c-warn)" />
                                : <Circle size={16} />}
                          </span>
                        </div>

                        <h3 className="lesson-card__title">
                          {lesson.title.replace(/^Leçon\s*\d+\s*:\s*/, '')}
                        </h3>
                        <p className="lesson-card__desc muted">{lesson.description}</p>

                        <div className="lesson-card__foot">
                          <span className="muted">
                            {lesson.exercises?.length ?? 0} exercices
                          </span>
                          {tried && (
                            <span className={isDone ? 'lesson-card__score is-done' : 'lesson-card__score'}>
                              {result.bestScore} / {result.total}
                            </span>
                          )}
                        </div>

                        <div className="lesson-card__kinds">
                          {kinds.map((k) => (
                            <span key={k} className="lesson-card__kind" title={EXERCISE_LABEL[k]}>
                              {EXERCISE_LABEL[k]}
                            </span>
                          ))}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <p className="muted" style={{ fontSize: '0.86rem', display: 'flex', gap: 'var(--sp-2)', alignItems: 'center' }}>
        <Lock size={14} /> Aucune leçon n’est verrouillée : l’ordre est conseillé, pas imposé.
      </p>
    </div>
  );
};

export default Lessons;
