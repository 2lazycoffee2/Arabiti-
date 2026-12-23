import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, ChevronRight } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { ArabicText } from '../components/ArabicText';
import SpeakButton from '../components/SpeakButton';
import { ExerciseRunner } from '../components/ExerciseRunner';
import data from '../data/stories.json';
import { LEVELS } from '../types/lesson';
import type { Exercise, Level } from '../types/lesson';
import { LEVEL_INFO } from '../data/course';
import './Stories.css';

type Story = {
  id: string;
  level: Level;
  title: string;
  arabicTitle: string;
  /** `turn` : la phrase est une réplique de dialogue. */
  segments: { arabic: string; translation: string; turn?: boolean }[];
  questions: Exercise[];
};

const stories = data as Story[];

/* ─── Liste ────────────────────────────────────────────────────────────── */

const Stories = () => {
  const { completedStories } = useAppContext();
  const read = new Set(completedStories);
  return (
    <div className="animate-fade-in stories">
      <header className="page-head">
        <div>
          <h1 className="page-head__title">Histoires</h1>
          <p className="page-head__sub">
            {stories.length} textes courts à lire et à écouter, suivis de deux questions.
          </p>
        </div>
      </header>
      {LEVELS.map((level) => (
        <section key={level}>
          <div className="unit__head">
            <h2>Niveau {level}</h2>
            <p>{LEVEL_INFO[level].goal}</p>
          </div>
          <ul className="unit__list">
            {stories.filter((s) => s.level === level).map((s) => (
              <li key={s.id}>
                <Link to={`/stories/${s.id}`} className={`lesson-row ${read.has(s.id) ? 'is-done' : ''}`}>
                  <span className="lesson-row__text"><strong>{s.title}</strong></span>
                  <ArabicText size="1.2rem" noRoman>{s.arabicTitle}</ArabicText>
                  {read.has(s.id)
                    ? <Check size={17} className="story-read" aria-label="Lue" />
                    : <ChevronRight size={17} className="lesson-row__go" aria-hidden="true" />}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

/* ─── Lecture ──────────────────────────────────────────────────────────── */

export const StoryPage = () => {
  const { storyId } = useParams();
  const story = stories.find((s) => s.id === storyId);
  if (!story) {
    return (
      <div className="notice">
        <h1>Histoire introuvable</h1>
        <Link to="/stories" className="btn btn--primary">Voir toutes les histoires</Link>
      </div>
    );
  }
  return <StoryReader key={story.id} story={story} />;
};

const StoryReader = ({ story }: { story: Story }) => {
  const { completeStory, completedStories } = useAppContext();
  const [allShown, setAllShown] = useState(false);
  const [shown, setShown] = useState<Set<number>>(new Set());
  const [phase, setPhase] = useState<'read' | 'quiz' | 'done'>('read');
  const [score, setScore] = useState(0);
  const siblings = stories.filter((s) => s.level === story.level);
  const next = siblings[siblings.indexOf(story) + 1];

  const toggle = (i: number) =>
    setShown((prev) => {
      const out = new Set(prev);
      if (!out.delete(i)) out.add(i);
      return out;
    });

  return (
    <article className="animate-fade-in story">
      <header>
        <Link to="/stories" className="lesson-head__crumb"><ArrowLeft size={15} /> Histoires · {story.level}</Link>
        <h1 className="story__title"><ArabicText size="clamp(1.8rem, 7vw, 2.4rem)">{story.arabicTitle}</ArabicText></h1>
        <p className="lesson-head__desc">
          {story.title}
          {completedStories.includes(story.id) && <span className="lesson-head__done"><Check size={15} /> Lue</span>}
        </p>
      </header>

      <div className="story__tools">
        <p>Touchez une phrase pour voir sa traduction.</p>
        <button type="button" className="ex-link" onClick={() => { setAllShown((v) => !v); setShown(new Set()); }}>
          {allShown ? 'Tout masquer' : 'Tout traduire'}
        </button>
      </div>

      <ol className="story__lines">
        {story.segments.map((s, i) => {
          const open = allShown !== shown.has(i);
          return (
            <li key={i}>
              <SpeakButton text={s.arabic} size="sm" label={`la phrase ${i + 1}`} />
              <button type="button" className="story__line" aria-expanded={open} onClick={() => toggle(i)}>
                <span dir="rtl">
                  {s.turn && <span aria-hidden="true">— </span>}
                  <ArabicText size="clamp(1.35rem, 5vw, 1.6rem)">{s.arabic}</ArabicText>
                </span>
                {open && <span className="story__fr">{s.translation}</span>}
              </button>
            </li>
          );
        })}
      </ol>

      <section className="panel">
        {phase === 'read' && (
          <div className="lesson-end story__end">
            <p>Avez-vous tout compris&#8239;? Deux questions pour le vérifier.</p>
            <button type="button" className="btn btn--primary btn--lg" onClick={() => setPhase('quiz')}>Répondre</button>
          </div>
        )}
        {phase === 'quiz' && (
          <ExerciseRunner
            exercises={story.questions}
            attemptKey={1}
            onFinish={(s) => { setScore(s); setPhase('done'); completeStory(story.id); }}
          />
        )}
        {phase === 'done' && (
          <div className="lesson-end story__end">
            <h2>{score === story.questions.length ? 'Tout est compris' : `${score} sur ${story.questions.length}`}</h2>
            <p>Les mots de l’histoire rejoignent vos révisions.</p>
            {next
              ? <Link to={`/stories/${next.id}`} className="btn btn--primary btn--lg">Histoire suivante</Link>
              : <Link to="/stories" className="btn btn--primary btn--lg">Choisir une autre histoire</Link>}
          </div>
        )}
      </section>
    </article>
  );
};

export default Stories;
