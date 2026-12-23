import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { ArabicText } from '../components/ArabicText';
import { LESSONS, LEVEL_INFO, lessonsOf } from '../data/course';
import { LEVELS } from '../types/lesson';
import { currentStreak, dueCount } from '../utils/progress';
import { hasStarted, nextLesson } from '../utils/path';
import './Home.css';

/* ──────────────────────────────────────────────────────────────────────────
   Accueil.

   Deux visages. À la première visite, une seule question : d'où partez-vous ?
   Ensuite, une seule réponse : voici ce qu'il y a à faire aujourd'hui.
────────────────────────────────────────────────────────────────────────── */

const Home = () => {
  const { progress } = useAppContext();
  return (
    <div className="animate-fade-in home">
      {hasStarted(progress) ? <Today /> : <Welcome />}
      <footer className="home__note">
        Un site fait pour consolider les bases de l’arabe, celles de son
        créateur comprises. Une erreur&#8239;?{' '}
        <a href="https://github.com/2lazycoffee2/Arabiti-/issues" target="_blank" rel="noreferrer">Signalez-la</a>.
      </footer>
    </div>
  );
};

const STARTS = [
  {
    to: '/lessons/a1-01',
    title: 'Je pars de zéro',
    text: 'On commence par l’écriture\u00A0: quatre idées simples, puis les 28 lettres. Aucune connaissance n’est nécessaire.',
  },
  {
    to: '/lessons/a1-11',
    title: 'Je sais déjà lire',
    text: 'Vous déchiffrez un mot avec ses voyelles. Passez directement à la première conversation.',
  },
  {
    to: '/examen',
    title: 'J’ai des bases à consolider',
    text: 'Un examen par niveau montre ce qui est acquis et les leçons à reprendre. C’est le meilleur point de départ.',
  },
];

const Welcome = () => (
  <>
    <header className="home__hero">
      <ArabicText size="clamp(2.6rem, 12vw, 4.2rem)" noRoman>أَهْلًا وَسَهْلًا</ArabicText>
      <h1>Apprendre l’arabe, de la première lettre à la lecture d’un journal</h1>
      <p>
        {LESSONS.length} leçons d’arabe standard réparties en trois niveaux, A1, A2 et
        B1, avec des exercices corrigés, de l’audio et un examen à la fin de chacun.
      </p>
    </header>
    <section>
      <h2>D’où partez-vous&#8239;?</h2>
      <ul className="home__starts">
        {STARTS.map((s) => (
          <li key={s.to}>
            <Link to={s.to} className="start">
              <span>
                <strong>{s.title}</strong>
                <span>{s.text}</span>
              </span>
              <ArrowRight size={19} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  </>
);

const Today = () => {
  const { progress, userName, completedLessons } = useAppContext();
  const next = nextLesson(progress);
  const due = dueCount(progress, 'vocab');
  const verbs = dueCount(progress, 'verb');
  const streak = currentStreak(progress);
  const done = new Set(completedLessons);

  return (
    <>
      <header>
        <h1>{userName ? `Bonjour ${userName}` : 'Bonjour'}</h1>
        <p className="page-head__sub">
          {streak > 1 ? `${streak} jours d’affilée. ` : ''}
          {due > 0
            ? 'Commencez par vos révisions, puis continuez le cours.'
            : 'Vos révisions sont à jour, place à la suite du cours.'}
        </p>
      </header>

      <section className="home__today">
        {next && (
          <Link to={`/lessons/${next.id}`} className="today today--main">
            <small>{next.level} · leçon {next.number}</small>
            <strong>{next.title}</strong>
            <span>{next.description}</span>
            <span className="btn btn--primary">{progress.lessons[next.id] ? 'Reprendre' : 'Commencer'} <ArrowRight size={17} /></span>
          </Link>
        )}
        <div className="home__side">
          <Link to="/vocabulary" className="today">
            <strong className="tabular">{due}</strong>
            <span>mot{due > 1 ? 's' : ''} à revoir</span>
          </Link>
          <Link to="/conjugaison" className="today">
            <strong className="tabular">{verbs}</strong>
            <span>verbe{verbs > 1 ? 's' : ''} à revoir</span>
          </Link>
        </div>
      </section>

      <section>
        <h2>Votre parcours</h2>
        <ul className="home__levels">
          {LEVELS.map((level) => {
            const list = lessonsOf(level);
            const count = list.filter((l) => done.has(l.id)).length;
            const exam = progress.exams[level];
            return (
              <li key={level}>
                <Link to={`/lessons?niveau=${level}`}>
                  <strong>{level}</strong>
                  <span className="home__goal">{LEVEL_INFO[level].goal}</span>
                  <span className="home__meter">
                    <span className="ex-run__bar"><i style={{ width: `${(count / list.length) * 100}%` }} /></span>
                    <small className="tabular">{count} / {list.length} leçons</small>
                    <small className={exam?.passedAt ? 'is-passed' : ''}>
                      {exam?.passedAt ? <><Check size={14} /> examen réussi</> : exam ? `examen\u00A0: ${exam.best}\u202F%` : 'examen à passer'}
                    </small>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
};

export default Home;
