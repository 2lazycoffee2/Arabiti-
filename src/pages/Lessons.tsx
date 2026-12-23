import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, ChevronRight, GraduationCap } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { COURSE, LESSONS, LEVEL_INFO, isLevel, lessonsOf } from '../data/course';
import { LEVELS } from '../types/lesson';
import type { Level } from '../types/lesson';
import { currentLevel } from '../utils/path';
import './Lessons.css';

/* ──────────────────────────────────────────────────────────────────────────
   Le parcours : trois niveaux du CECRL, découpés en unités, et un examen au
   bout de chacun. Un seul niveau à l'écran à la fois.
────────────────────────────────────────────────────────────────────────── */

const Lessons = () => {
  const { completedLessons, progress } = useAppContext();
  const [params, setParams] = useSearchParams();
  const done = useMemo(() => new Set(completedLessons), [completedLessons]);

  const asked = params.get('niveau')?.toUpperCase() ?? '';
  const [fallback] = useState<Level>(() => currentLevel(progress));
  const level = isLevel(asked) ? asked : fallback;

  const units = COURSE.find((c) => c.level === level)!.units;
  const refs = lessonsOf(level);
  const passed = refs.filter((l) => done.has(l.id)).length;
  const next = refs.find((l) => !done.has(l.id));
  const exam = progress.exams[level];

  return (
    <div className="animate-fade-in course">
      <header className="page-head">
        <div>
          <h1 className="page-head__title">Cours</h1>
          <p className="page-head__sub">
            {LESSONS.length} leçons d’arabe standard, de la première lettre au niveau B1.
          </p>
        </div>
      </header>

      <nav className="level-tabs" role="tablist" aria-label="Niveaux">
        {LEVELS.map((lv) => {
          const list = lessonsOf(lv);
          const count = list.filter((l) => done.has(l.id)).length;
          return (
            <button
              key={lv}
              role="tab"
              aria-selected={lv === level}
              onClick={() => setParams({ niveau: lv }, { replace: true })}
            >
              <strong>{lv}</strong>
              <span>{LEVEL_INFO[lv].name}</span>
              <em className="tabular">{count} / {list.length}</em>
            </button>
          );
        })}
      </nav>

      <div className="course__goal">
        <p>{LEVEL_INFO[level].goal}</p>
        {next && (
          <Link to={`/lessons/${next.id}`} className="btn btn--primary">
            {passed === 0 ? 'Commencer' : 'Continuer'} <ChevronRight size={17} />
          </Link>
        )}
      </div>

      {units.map((unit) => (
        <section key={unit.id} className="unit" aria-labelledby={`unit-${unit.id}`}>
          <div className="unit__head">
            <h2 id={`unit-${unit.id}`}>{unit.title}</h2>
            <p>{unit.description}</p>
          </div>
          <ol className="unit__list">
            {unit.lessons.map((lesson) => {
              const ref = refs.find((r) => r.id === lesson.id)!;
              const result = progress.lessons[lesson.id];
              const ok = done.has(lesson.id);
              return (
                <li key={lesson.id}>
                  <Link
                    to={`/lessons/${lesson.id}`}
                    className={`lesson-row ${ok ? 'is-done' : ''} ${next?.id === lesson.id ? 'is-next' : ''}`}
                  >
                    <span className="lesson-row__num tabular">{ok ? <Check size={16} aria-label="Validée" /> : ref.number}</span>
                    <span className="lesson-row__text">
                      <strong>{lesson.title}</strong>
                      <span>{lesson.description}</span>
                    </span>
                    {result && (
                      <span className="lesson-row__score tabular">{result.bestScore} / {result.total}</span>
                    )}
                    <ChevronRight size={17} className="lesson-row__go" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <Link to={`/examen/${level.toLowerCase()}`} className={`exam-row ${exam?.passedAt ? 'is-done' : ''}`}>
        <GraduationCap size={26} strokeWidth={1.6} aria-hidden="true" />
        <span className="lesson-row__text">
          <strong>Examen {level}</strong>
          <span>
            {exam?.passedAt ? `Réussi avec ${exam.best}\u202F%`
              : exam ? `Meilleur résultat\u00A0: ${exam.best}\u202F%. Il faut 60\u202F% pour réussir.`
                : 'Écoute, lecture, langue et écriture. Accessible dès maintenant, même sans avoir fait les leçons.'}
          </span>
        </span>
        <ChevronRight size={17} className="lesson-row__go" aria-hidden="true" />
      </Link>
    </div>
  );
};

export default Lessons;
