import { useMemo, useState } from 'react';
import rawStories from '../data/stories.json';
import { useAppContext } from '../context/AppContext';
import { BookOpen, ChevronDown, ChevronUp, CheckCircle, Eye, EyeOff } from 'lucide-react';
import { ArabicText } from '../components/ArabicText';
import SpeakButton from '../components/SpeakButton';

type Segment = { arabic: string; translation: string; romanization?: string };
type Story = { id: string; title: string; difficulty: string; segments: Segment[] };

const stories = rawStories as Story[];

const DIFFICULTY_COLOR: Record<string, string> = {
  'Débutant': '#10b981',
  'Intermédiaire': '#f59e0b',
  'Avancé': '#ef4444',
};

const Stories = () => {
  const [difficulty, setDifficulty] = useState('Tous');
  const [openId, setOpenId] = useState<string | null>(null);
  /* Mode « lecture seule » : masque la colonne française pour forcer la
     compréhension avant de vérifier. */
  const [hideTranslation, setHideTranslation] = useState(false);
  const { completeStory, completedStories } = useAppContext();

  const filtered = useMemo(
    () => (difficulty === 'Tous' ? stories : stories.filter((s) => s.difficulty === difficulty)),
    [difficulty],
  );

  const doneCount = completedStories.length;

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 className="text-gradient" style={{ fontSize: 'clamp(1.8rem, 6vw, 2.4rem)' }}>Histoires courtes</h1>
        <p style={{ color: 'var(--pk-text-secondary)', fontSize: '1.05rem' }}>
          {stories.length} récits bilingues · {doneCount} lu{doneCount > 1 ? 's' : ''}
        </p>
      </div>

      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
        {['Tous', 'Débutant', 'Intermédiaire', 'Avancé'].map((diff) => (
          <button
            key={diff}
            onClick={() => { setDifficulty(diff); setOpenId(null); }}
            style={{
              padding: '0.55rem 1.1rem', borderRadius: '50px', fontSize: '0.9rem', fontWeight: 600,
              border: `1px solid ${difficulty === diff ? 'var(--pk-primary)' : 'var(--pk-border)'}`,
              background: difficulty === diff ? 'var(--pk-primary)' : 'var(--pk-surface)',
              color: difficulty === diff ? 'white' : 'var(--pk-text-secondary)',
            }}
          >
            {diff}
          </button>
        ))}

        <button
          onClick={() => setHideTranslation((h) => !h)}
          className="action-btn"
          style={{ width: 'auto', marginLeft: 'auto', padding: '0.55rem 1rem', borderRadius: '50px', fontSize: '0.85rem' }}
          title="Masquer la traduction pour lire en autonomie"
        >
          {hideTranslation ? <EyeOff size={16} /> : <Eye size={16} />}
          {hideTranslation ? 'Traduction masquée' : 'Traduction visible'}
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        {filtered.map((story) => {
          const isOpen = openId === story.id;
          const isDone = completedStories.includes(story.id);
          const color = DIFFICULTY_COLOR[story.difficulty] ?? 'var(--pk-text-secondary)';

          return (
            <div
              key={story.id}
              className="glass-panel"
              style={{
                overflow: 'hidden', padding: 0,
                border: `1px solid ${isDone ? 'rgba(16, 185, 129, 0.35)' : 'var(--pk-border)'}`,
              }}
            >
              <div
                className="section-header"
                role="button"
                tabIndex={0}
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : story.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpenId(isOpen ? null : story.id); }
                }}
                style={{ borderBottom: isOpen ? '1px solid var(--pk-border)' : 'none' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flex: 1, minWidth: 0 }}>
                  <BookOpen size={20} color={isDone ? '#10b981' : 'var(--pk-primary)'} style={{ flexShrink: 0 }} />
                  <h2 style={{ color: isDone ? '#10b981' : 'var(--pk-text-primary)', fontSize: '1.1rem' }}>
                    {story.title}
                  </h2>
                  {isDone && <CheckCircle size={18} color="#10b981" style={{ flexShrink: 0 }} />}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexShrink: 0 }}>
                  <span
                    style={{
                      color, fontSize: '0.8rem', fontWeight: 600,
                      background: `${color}1a`, padding: '0.3rem 0.7rem', borderRadius: '50px',
                      border: `1px solid ${color}44`, whiteSpace: 'nowrap',
                    }}
                  >
                    {story.difficulty}
                  </span>
                  {isOpen ? <ChevronUp size={22} color="var(--pk-text-secondary)" /> : <ChevronDown size={22} color="var(--pk-text-secondary)" />}
                </div>
              </div>

              {isOpen && (
                <div className="animate-fade-in" style={{ padding: 'clamp(1rem, 3vw, 1.8rem)' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {story.segments.map((segment, index) => (
                      <div
                        key={index}
                        className={hideTranslation ? 'story-row story-row--solo' : 'story-row'}
                        style={{ background: index % 2 === 0 ? 'var(--pk-surface)' : 'transparent' }}
                      >
                        <div style={{ textAlign: 'right' }}>
                          <div className="row" style={{ justifyContent: 'flex-end', gap: '0.6rem', alignItems: 'flex-start' }}>
                            <SpeakButton text={segment.arabic} withSlow size="sm" />
                            <ArabicText size="clamp(1.4rem, 4.5vw, 1.8rem)" noRoman style={{ display: 'block', flex: 1 }}>
                              {segment.arabic}
                            </ArabicText>
                          </div>
                          {segment.romanization && (
                            <p className="roman-text" style={{ marginTop: '0.4rem', fontSize: '0.9rem', textAlign: 'right' }}>
                              {segment.romanization}
                            </p>
                          )}
                        </div>
                        {!hideTranslation && (
                          <div style={{ display: 'flex', alignItems: 'center' }}>
                            <p style={{ color: 'var(--pk-text-secondary)', fontSize: '1.02rem', margin: 0, lineHeight: 1.7 }}>
                              {segment.translation}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop: '1.8rem', display: 'flex', justifyContent: 'center' }}>
                    {isDone ? (
                      <button
                        onClick={() => completeStory(story.id)}
                        style={{
                          color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.5rem',
                          fontWeight: 'bold', padding: '0.8rem 1.4rem', borderRadius: '12px',
                          border: '1px solid rgba(16,185,129,0.4)', background: 'rgba(16,185,129,0.08)',
                        }}
                        title="Retirer de la liste des histoires lues"
                      >
                        <CheckCircle size={18} /> Histoire terminée
                      </button>
                    ) : (
                      <button
                        onClick={() => completeStory(story.id)}
                        className="bg-gradient-primary"
                        style={{ padding: '0.9rem 1.8rem', borderRadius: '12px', color: 'white', fontWeight: 'bold' }}
                      >
                        Marquer comme terminée
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Stories;
