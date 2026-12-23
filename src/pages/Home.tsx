import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles, ArrowRight, Brain, Gamepad2, User, Check, Info,
  Type, Book, BookOpen, Edit3, Flame,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import lessonsData from '../data/lessons.json';
import vocabData from '../data/vocabulary.json';
import conjugationsData from '../data/conjugations.json';
import { currentStreak, dueCount } from '../utils/progress';

const Home = () => {
  const { userName, setUserName, progress, completedLessons } = useAppContext();
  const [showModal, setShowModal] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const navigate = useNavigate();

  const vocabIds = useMemo(() => vocabData.map((w) => w.id), []);
  const verbIds = useMemo(() => conjugationsData.map((v) => v.id), []);
  const due = dueCount(progress, 'vocab', vocabIds) + dueCount(progress, 'verb', verbIds);
  const streak = currentStreak(progress);
  const started = completedLessons.length > 0 || progress.xp > 0;

  /* Reprendre là où l'on s'est arrêté : première leçon non validée. */
  const nextLesson = useMemo(
    () => lessonsData.find((l) => !completedLessons.includes(l.id)) ?? null,
    [completedLessons],
  );

  const handleStart = (e: React.MouseEvent) => {
    if (!userName) {
      e.preventDefault();
      setShowModal(true);
    }
  };

  const saveName = () => {
    if (!nameInput.trim()) return;
    setUserName(nameInput.trim());
    setShowModal(false);
    navigate('/alphabet');
  };

  return (
    <div
      className="animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 'var(--sp-6)', marginTop: started ? 0 : 'var(--sp-4)' }}
    >
      {/* ── Reprise de parcours ─────────────────────────────────────────── */}
      {started && (
        <div
          className="glass-panel"
          style={{ width: '100%', maxWidth: '760px', textAlign: 'left', display: 'flex', flexWrap: 'wrap', gap: '1.2rem', alignItems: 'center' }}
        >
          <div style={{ flex: 1, minWidth: '220px' }}>
            <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.85rem', margin: 0, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {userName ? `Bon retour, ${userName}` : 'Bon retour'}
            </p>
            <p style={{ fontSize: '1.05rem', margin: '0.3rem 0 0' }}>
              {streak > 0 && (
                <span style={{ color: '#f97316', fontWeight: 700, marginRight: '0.6rem' }}>
                  <Flame size={15} style={{ verticalAlign: '-2px' }} /> {streak} jour{streak > 1 ? 's' : ''}
                </span>
              )}
              {completedLessons.length} / {lessonsData.length} leçons validées
              {due > 0 && ` · ${due} révision${due > 1 ? 's' : ''} en attente`}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            {due > 0 && (
              <Link
                to="/vocabulary"
                className="bg-gradient-primary"
                style={{ padding: '0.75rem 1.3rem', borderRadius: '10px', color: 'white', fontWeight: 'bold', fontSize: '0.92rem' }}
              >
                Réviser
              </Link>
            )}
            {nextLesson && (
              <Link
                to={`/lessons/${nextLesson.id}`}
                className="action-btn"
                style={{ width: 'auto', padding: '0.75rem 1.3rem', borderRadius: '10px', fontSize: '0.92rem' }}
              >
                Reprendre : {nextLesson.title.split(':')[0]}
              </Link>
            )}
          </div>
        </div>
      )}

      {/* ── Accroche ────────────────────────────────────────────────────── */}
      <div style={{ maxWidth: '760px' }}>
        <h1 style={{ fontSize: 'clamp(1.75rem, 5.5vw, 3rem)', marginBottom: 'var(--sp-3)', color: 'var(--pk-text-primary)' }}>
          Apprenez l'arabe de manière <span className="text-gradient">interactive</span>
        </h1>
        <p style={{ fontSize: 'clamp(0.95rem, 2.5vw, 1.1rem)', color: 'var(--pk-text-secondary)', marginBottom: 'var(--sp-5)', lineHeight: 1.6, maxWidth: '58ch', marginInline: 'auto' }}>
          {lessonsData.length} leçons, {vocabData.length} mots, {conjugationsData.length} verbes
          conjugués et des histoires bilingues — avec les voyelles et la
          prononciation affichées ou masquées à votre convenance.
        </p>

        <Link
          to="/alphabet"
          onClick={handleStart}
          className="bg-gradient-primary"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
            padding: '1rem 2rem', borderRadius: '50px', fontSize: '1.05rem',
            fontWeight: 'bold', color: 'white',
            boxShadow: '0 10px 25px rgba(99, 102, 241, 0.35)',
          }}
        >
          <Sparkles size={20} /> {started ? 'Continuer' : "Commencer par l'alphabet"} <ArrowRight size={18} />
        </Link>
      </div>

      {/* ── Les quatre sections ─────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem', width: '100%', maxWidth: '900px' }}>
        <SectionLink to="/alphabet" icon={<Type size={24} />} title="Alphabet" text="Les 28 lettres, leurs formes et le tachkīl." />
        <SectionLink to="/lessons" icon={<Book size={24} />} title="Cours" text={`${lessonsData.length} leçons progressives avec exercices corrigés.`} />
        <SectionLink to="/vocabulary" icon={<Brain size={24} />} title="Vocabulaire" text="Révision espacée : chaque mot revient quand il faut." />
        <SectionLink to="/conjugaison" icon={<Edit3 size={24} />} title="Conjugaison" text="Passé, présent, futur et impératif de 26 verbes." />
        <SectionLink to="/stories" icon={<BookOpen size={24} />} title="Histoires" text="Des récits en arabe avec la traduction en regard." />
        <SectionLink to="/profile" icon={<Gamepad2 size={24} />} title="Progression" text="Série, badges et niveau de mémorisation." />
      </div>

      {/* ── Avertissement ───────────────────────────────────────────────── */}
      <div
        style={{
          maxWidth: '700px', background: 'rgba(245, 158, 11, 0.08)',
          border: '1px solid rgba(245, 158, 11, 0.3)', padding: '1.3rem',
          borderRadius: '12px', display: 'flex', gap: '1rem', alignItems: 'flex-start', textAlign: 'left',
        }}
      >
        <Info size={22} style={{ color: '#f59e0b', marginTop: '0.15rem', flexShrink: 0 }} />
        <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.93rem', lineHeight: 1.65, margin: 0 }}>
          <strong style={{ color: 'var(--pk-text-primary)' }}>Avertissement :</strong> ce site
          a été créé pour consolider les bases de l'arabe — celles de son
          créateur comprises. Des erreurs restent possibles, n'hésitez pas à les
          signaler.
        </p>
      </div>

      {/* ── Modale de bienvenue ─────────────────────────────────────────── */}
      {showModal && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem',
          }}
          onClick={() => setShowModal(false)}
        >
          <div
            className="glass-panel"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '430px', width: '100%', padding: '2.2rem', textAlign: 'center', border: '1px solid var(--pk-primary)' }}
          >
            <div
              style={{
                width: '60px', height: '60px', borderRadius: '50%', margin: '0 auto 1.3rem',
                background: 'var(--pk-primary)', color: 'white',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <User size={28} />
            </div>

            <h2 style={{ fontSize: '1.6rem', marginBottom: '0.8rem' }}>Bienvenue !</h2>
            <p style={{ color: 'var(--pk-text-secondary)', marginBottom: '1.6rem', lineHeight: 1.6 }}>
              Sous quel nom voulez-vous suivre votre progression ?
            </p>

            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Ex : Amira, Karim…"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && saveName()}
              style={{
                width: '100%', padding: '0.9rem 1.1rem', borderRadius: '12px', marginBottom: '1.3rem',
                background: 'var(--pk-surface-solid)', border: '1px solid var(--pk-border)',
                color: 'var(--pk-text-primary)', fontSize: '1.05rem', outline: 'none',
              }}
            />

            <button
              onClick={saveName}
              disabled={!nameInput.trim()}
              className="bg-gradient-primary"
              style={{
                width: '100%', padding: '0.95rem', borderRadius: '12px', color: 'white',
                fontWeight: 'bold', fontSize: '1.05rem',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                opacity: nameInput.trim() ? 1 : 0.5,
                cursor: nameInput.trim() ? 'pointer' : 'not-allowed',
              }}
            >
              C'est parti <Check size={18} />
            </button>

            <button
              onClick={() => { setShowModal(false); navigate('/alphabet'); }}
              style={{ marginTop: '0.9rem', color: 'var(--pk-text-secondary)', fontSize: '0.88rem', textDecoration: 'underline' }}
            >
              Plus tard
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const SectionLink = ({
  to, icon, title, text,
}: {
  to: string; icon: React.ReactNode; title: string; text: string;
}) => (
  <Link
    to={to}
    className="glass-panel hover-lift"
    style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '0.6rem', padding: '1.4rem 1.1rem' }}
  >
    <div style={{ background: 'rgba(99, 102, 241, 0.15)', padding: '0.8rem', borderRadius: '50%', color: 'var(--pk-primary)' }}>
      {icon}
    </div>
    <h3 style={{ color: 'var(--pk-text-primary)', fontSize: '1.05rem', margin: 0 }}>{title}</h3>
    <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.87rem', lineHeight: 1.55, margin: 0 }}>{text}</p>
  </Link>
);

export default Home;
