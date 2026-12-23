import { useMemo, useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { isDarkTheme } from '../utils/theme';
import type { Theme } from '../utils/theme';
import lessonsData from '../data/lessons.json';
import storiesData from '../data/stories.json';
import vocabData from '../data/vocabulary.json';
import conjugationsData from '../data/conjugations.json';
import alphabetData from '../data/alphabet.json';
import {
  Award, TrendingUp, Settings, Sun, Type, Globe, AlertTriangle, Trash2, X,
  Calendar, Clock, Target, Flame, Zap, Volume2,
} from 'lucide-react';
import SpeakButton from '../components/SpeakButton';
import { VOICES } from '../utils/speech';
import {
  currentStreak, longestStreak, activeDays, daysSinceStart, activityCalendar,
  masteryBreakdown, dueCount,
} from '../utils/progress';
import { computeBadges, isUnlocked } from '../utils/badges';

/* ──────────────────────────────────────────────────────────────────────────
   Profil.

   L'ancienne page lisait `pa-streak`, `pa-study-time`, `pa-start-date` et
   `pa-last-activity` — quatre clés que rien n'écrivait jamais. « Jours
   d'apprentissage » affichait donc toujours 1, la série 0, et les minutes par
   session 0. Tout vient désormais du suivi réel.
────────────────────────────────────────────────────────────────────────── */

const LESSON_CATEGORIES = ['Débutant', 'Intermédiaire', 'Conversation', 'Avancé'];

const THEMES: { id: Theme; label: string; swatch: string }[] = [
  { id: 'light', label: 'Clair', swatch: '#6366f1' },
  { id: 'dark', label: 'Sombre', swatch: '#4f46e5' },
  { id: 'pink-light', label: '🌸 Rose clair', swatch: '#ec4899' },
  { id: 'pink', label: '🌸 Rose sombre', swatch: '#be185d' },
  { id: 'green-light', label: '🌿 Vert clair', swatch: '#10b981' },
  { id: 'green-dark', label: '🌿 Vert sombre', swatch: '#047857' },
];

const Profile = () => {
  const {
    progress, completedLessons, completedStories,
    showTashkeel, setShowTashkeel,
    showRomanization, setShowRomanization,
    theme, setTheme, userName, setUserName, resetData,
    voiceId, setVoiceId,
  } = useAppContext();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(userName);

  const vocabIds = useMemo(() => vocabData.map((w) => w.id), []);
  const verbIds = useMemo(() => conjugationsData.map((v) => v.id), []);
  const letterIds = useMemo(
    () => alphabetData.filter((l) => l.category === 'Lettres').map((l) => l.id),
    [],
  );

  const vocabMastery = masteryBreakdown(progress, 'vocab', vocabIds);
  const verbMastery = masteryBreakdown(progress, 'verb', verbIds);
  const letterMastery = masteryBreakdown(progress, 'letter', letterIds);

  const streak = currentStreak(progress);
  const best = longestStreak(progress);
  const days = activeDays(progress);
  const since = daysSinceStart(progress);
  const calendar = activityCalendar(progress, 35);
  const maxXp = Math.max(1, ...calendar.map((d) => d.xp));

  const studyMinutes = Math.round(progress.studySeconds / 60);
  const minutesPerActiveDay = days > 0 ? Math.round(studyMinutes / days) : 0;

  const dueVocab = dueCount(progress, 'vocab', vocabIds);
  const dueVerbs = dueCount(progress, 'verb', verbIds);

  const badges = useMemo(() => {
    const lessonsByCategory: Record<string, string[]> = {};
    for (const cat of LESSON_CATEGORIES) {
      lessonsByCategory[cat] = lessonsData.filter((l) => l.category === cat).map((l) => l.id);
    }
    return computeBadges(progress, {
      lessonsByCategory,
      totalLessons: lessonsData.length,
      totalStories: storiesData.length,
      letterIds,
      vocabIds,
      verbIds,
    });
  }, [progress, letterIds, vocabIds, verbIds]);

  const unlockedCount = badges.filter(isUnlocked).length;

  const saveName = () => {
    setUserName(nameDraft.trim());
    setEditingName(false);
  };

  return (
    <div
      className="animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', gap: '2rem', maxWidth: '1000px', margin: '0 auto', paddingBottom: '3rem' }}
    >
      {/* ── En-tête ─────────────────────────────────────────────────────── */}
      <div>
        {editingName ? (
          <div style={{ display: 'flex', gap: '0.6rem', maxWidth: '420px' }}>
            <input
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveName()}
              autoFocus
              placeholder="Votre prénom"
              style={{
                flex: 1, padding: '0.7rem 1rem', borderRadius: '10px',
                background: 'var(--pk-surface-solid)', border: '1px solid var(--pk-border)',
                color: 'var(--pk-text-primary)', fontSize: '1rem',
              }}
            />
            <button onClick={saveName} className="bg-gradient-primary" style={{ padding: '0.7rem 1.2rem', borderRadius: '10px', color: 'white', fontWeight: 'bold' }}>
              OK
            </button>
          </div>
        ) : (
          <h1 className="text-gradient" style={{ fontSize: 'clamp(1.8rem, 6vw, 2.5rem)', marginBottom: '0.4rem' }}>
            {userName ? `Profil de ${userName}` : 'Mon profil'}
            <button
              onClick={() => { setNameDraft(userName); setEditingName(true); }}
              style={{ marginLeft: '0.8rem', fontSize: '0.8rem', color: 'var(--pk-text-secondary)', WebkitTextFillColor: 'var(--pk-text-secondary)', textDecoration: 'underline' }}
            >
              {userName ? 'modifier' : 'ajouter mon nom'}
            </button>
          </h1>
        )}
        <p style={{ color: 'var(--pk-text-secondary)', fontSize: '1.05rem' }}>
          {since} jour{since > 1 ? 's' : ''} depuis le début · {progress.xp} XP · {unlockedCount} badge{unlockedCount > 1 ? 's' : ''} sur {badges.length}
        </p>
      </div>

      {/* ── Chiffres du jour ────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem' }}>
        <StatTile icon={<Flame size={22} />} color="#f97316" value={streak} label={`Jours d'affilée`} hint={best > streak ? `record : ${best}` : undefined} />
        <StatTile icon={<Calendar size={22} />} color="var(--pk-primary)" value={days} label="Jours actifs" hint={`sur ${since}`} />
        <StatTile icon={<Clock size={22} />} color="var(--pk-secondary)" value={studyMinutes >= 120 ? `${Math.round(studyMinutes / 60)} h` : `${studyMinutes} min`} label="Temps d'étude" hint={minutesPerActiveDay ? `${minutesPerActiveDay} min/jour actif` : undefined} />
        <StatTile icon={<Zap size={22} />} color="var(--pk-accent)" value={progress.xp} label="XP cumulés" />
      </div>

      {/* ── À réviser aujourd'hui ───────────────────────────────────────── */}
      {(dueVocab > 0 || dueVerbs > 0) && (
        <div
          className="glass-panel"
          style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', borderLeft: '4px solid var(--pk-accent)' }}
        >
          <Target size={22} style={{ color: 'var(--pk-accent)', flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: '200px' }}>
            <strong>À réviser aujourd'hui</strong>
            <div style={{ color: 'var(--pk-text-secondary)', fontSize: '0.9rem' }}>
              {dueVocab > 0 && `${dueVocab} mot${dueVocab > 1 ? 's' : ''}`}
              {dueVocab > 0 && dueVerbs > 0 && ' · '}
              {dueVerbs > 0 && `${dueVerbs} verbe${dueVerbs > 1 ? 's' : ''}`}
            </div>
          </div>
        </div>
      )}

      {/* ── Activité ────────────────────────────────────────────────────── */}
      <div className="glass-panel">
        <h3 style={{ margin: '0 0 1.2rem', display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <TrendingUp size={20} color="var(--pk-accent)" /> Activité des 5 dernières semaines
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', maxWidth: '340px' }}>
          {calendar.map(({ day, xp }) => {
            const intensity = xp === 0 ? 0 : 0.25 + 0.75 * (xp / maxXp);
            return (
              <div
                key={day}
                title={`${new Date(day).toLocaleDateString('fr-FR')} — ${xp} XP`}
                style={{
                  aspectRatio: '1',
                  borderRadius: '4px',
                  background: xp === 0 ? 'var(--pk-surface-solid)' : `rgba(16, 185, 129, ${intensity})`,
                  border: '1px solid var(--pk-border)',
                }}
              />
            );
          })}
        </div>
        <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.8rem', marginTop: '0.8rem' }}>
          Chaque carré est un jour. Plus il est vert, plus vous avez travaillé ce jour-là.
        </p>
      </div>

      {/* ── Progression par domaine ─────────────────────────────────────── */}
      <div className="glass-panel">
        <h3 style={{ margin: '0 0 1.5rem', display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <Target size={20} color="var(--pk-primary)" /> Progression
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
          <Bar label="Leçons validées" value={completedLessons.length} total={lessonsData.length} color="var(--pk-primary)" />
          <Bar label="Histoires lues" value={completedStories.length} total={storiesData.length} color="var(--pk-secondary)" />
          <Bar label="Alphabet mémorisé" value={letterMastery.acquis} total={letterMastery.total} color="#0ea5e9" />
          <Bar label="Vocabulaire mémorisé" value={vocabMastery.acquis} total={vocabMastery.total} color="var(--pk-accent)" />
          <Bar label="Verbes mémorisés" value={verbMastery.acquis} total={verbMastery.total} color="#ec4899" />
        </div>

        <h4 style={{ margin: '2rem 0 1rem', fontSize: '0.95rem', color: 'var(--pk-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Détail du vocabulaire
        </h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '0.7rem' }}>
          <MasteryTile count={vocabMastery.neuf} label="Jamais vus" color="#64748b" />
          <MasteryTile count={vocabMastery.fragile} label="Fragiles" color="#ef4444" />
          <MasteryTile count={vocabMastery.enCours} label="En cours" color="#f59e0b" />
          <MasteryTile count={vocabMastery.acquis} label="Mémorisés" color="#22c55e" />
        </div>
        <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.8rem', marginTop: '0.9rem', lineHeight: 1.6 }}>
          Un mot n'est « mémorisé » qu'après avoir été retrouvé plusieurs fois à
          des intervalles croissants (1 jour, 3 jours, 1 semaine, 3 semaines).
          Le voir une fois ne suffit pas.
        </p>
      </div>

      {/* ── Badges ──────────────────────────────────────────────────────── */}
      <div className="glass-panel">
        <h3 style={{ margin: '0 0 1.5rem', display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <Award size={20} color="var(--pk-locked)" /> Badges — {unlockedCount} / {badges.length}
        </h3>
        {(['Parcours', 'Mémoire', 'Régularité'] as const).map((group) => (
          <div key={group} style={{ marginBottom: '1.8rem' }}>
            <h4 style={{ fontSize: '0.8rem', color: 'var(--pk-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.9rem' }}>
              {group}
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: '0.8rem' }}>
              {badges.filter((b) => b.group === group).map((badge) => {
                const done = isUnlocked(badge);
                const pct = Math.round((badge.current / badge.target) * 100);
                return (
                  <div
                    key={badge.id}
                    title={badge.desc}
                    style={{
                      padding: '0.9rem',
                      borderRadius: '12px',
                      background: 'var(--pk-surface-solid)',
                      border: `1px solid ${done ? badge.color : 'var(--pk-border)'}`,
                      display: 'flex', gap: '0.8rem', alignItems: 'center',
                    }}
                  >
                    <div
                      style={{
                        width: '42px', height: '42px', borderRadius: '50%', flexShrink: 0,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem',
                        background: done ? `${badge.color}22` : 'var(--pk-surface)',
                        filter: done ? 'none' : 'grayscale(1)',
                        opacity: done ? 1 : 0.45,
                      }}
                    >
                      {badge.icon}
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{badge.title}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--pk-text-secondary)', marginBottom: '0.35rem' }}>
                        {done ? 'Débloqué' : `${badge.current} / ${badge.target}`}
                      </div>
                      <div className="progress-track" style={{ height: '4px' }}>
                        <div className="progress-fill" style={{ width: `${pct}%`, background: badge.color }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* ── Dernières leçons validées ───────────────────────────────────── */}
      <div className="glass-panel">
        <h3 style={{ margin: '0 0 1.2rem' }}>Dernières leçons validées</h3>
        {completedLessons.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {completedLessons
              .map((id) => ({ id, lesson: lessonsData.find((l) => l.id === id), at: progress.lessons[id]?.lastAt ?? '' }))
              .filter((row) => row.lesson)
              .sort((a, b) => b.at.localeCompare(a.at))
              .slice(0, 5)
              .map(({ id, lesson, at }) => (
                <div
                  key={id}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap',
                    padding: '0.7rem 1rem', background: 'var(--pk-surface-solid)',
                    borderRadius: '10px', border: '1px solid var(--pk-border)',
                  }}
                >
                  <span style={{ fontSize: '0.95rem', fontWeight: 500, flex: 1, minWidth: '160px' }}>{lesson!.title}</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--pk-text-secondary)' }}>
                    {progress.lessons[id].bestScore}/{progress.lessons[id].total}
                    {at && ` · ${new Date(at).toLocaleDateString('fr-FR')}`}
                  </span>
                </div>
              ))}
          </div>
        ) : (
          <p style={{ color: 'var(--pk-text-secondary)', fontStyle: 'italic' }}>
            Aucune leçon validée pour l'instant — il faut 80 % de bonnes réponses.
          </p>
        )}
      </div>

      {/* ── Réglages ────────────────────────────────────────────────────── */}
      <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <Settings size={20} color="var(--pk-primary)" /> Réglages
        </h3>

        <Toggle
          icon={<Type size={18} />}
          label="Afficher le tachkīl"
          hint="Les voyelles brèves au-dessus et en dessous des lettres"
          checked={showTashkeel}
          onChange={() => setShowTashkeel(!showTashkeel)}
        />
        <Toggle
          icon={<Globe size={18} />}
          label="Afficher la romanisation"
          hint="La prononciation en caractères latins, sous chaque mot arabe"
          checked={showRomanization}
          onChange={() => setShowRomanization(!showRomanization)}
        />

        <div style={{ borderTop: '1px solid var(--pk-border)', paddingTop: '1.2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginBottom: '0.4rem' }}>
            <Volume2 size={18} color="var(--pk-text-secondary)" />
            <span style={{ fontWeight: 600 }}>Voix</span>
          </div>
          <p className="muted" style={{ fontSize: '0.82rem', margin: '0 0 0.9rem' }}>
            {VOICES.length > 1
              ? 'Utilisée partout où l’on peut écouter. Essayez-les avant de choisir.'
              : 'Utilisée partout où l’on peut écouter.'}
          </p>
          <div className="stack stack--2">
            {VOICES.map((v) => {
              const active = voiceId === v.id;
              return (
                <div
                  key={v.id}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 'var(--sp-3)',
                    padding: 'var(--sp-3)', borderRadius: 'var(--r-md)',
                    background: 'var(--pk-surface-solid)',
                    border: `1px solid ${active ? 'var(--pk-primary)' : 'var(--pk-border)'}`,
                  }}
                >
                  {VOICES.length > 1 ? (
                    <button
                      onClick={() => setVoiceId(v.id)}
                      aria-pressed={active}
                      style={{
                        flex: 1, display: 'flex', alignItems: 'center', gap: 'var(--sp-3)',
                        textAlign: 'left', color: 'inherit',
                      }}
                    >
                      <span
                        style={{
                          width: '18px', height: '18px', borderRadius: '50%', flexShrink: 0,
                          border: `2px solid ${active ? 'var(--pk-primary)' : 'var(--pk-border)'}`,
                          background: active
                            ? 'radial-gradient(circle, var(--pk-primary) 45%, transparent 47%)'
                            : 'transparent',
                        }}
                      />
                      <span>
                        <span style={{ fontWeight: 600 }}>{v.label}</span>
                        <span className="muted" style={{ fontSize: '0.8rem', marginLeft: '0.5rem' }}>
                          {v.gender} · {v.accent}
                        </span>
                      </span>
                    </button>
                  ) : (
                    <span style={{ flex: 1 }}>
                      <span style={{ fontWeight: 600 }}>{v.label}</span>
                      <span className="muted" style={{ fontSize: '0.8rem', marginLeft: '0.5rem' }}>
                        {v.gender} · {v.accent}
                      </span>
                    </span>
                  )}
                  {/* L'aperçu force la voix de la ligne, pas celle en cours. */}
                  <SpeakButton text="مَرْحَبًا، كَيْفَ حَالُكَ؟" voice={v.id} size="sm" label={`aperçu ${v.label}`} />
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--pk-border)', paddingTop: '1.2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginBottom: '0.9rem' }}>
            <Sun size={18} color="var(--pk-text-secondary)" />
            <span style={{ fontWeight: 600 }}>Apparence</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.6rem',
                  padding: '0.6rem 0.8rem', borderRadius: '10px', fontSize: '0.85rem', fontWeight: 600,
                  background: theme === t.id ? t.swatch : 'var(--pk-surface-solid)',
                  color: theme === t.id ? 'white' : 'var(--pk-text-primary)',
                  border: `1px solid ${theme === t.id ? t.swatch : 'var(--pk-border)'}`,
                }}
              >
                <span
                  style={{
                    width: '12px', height: '12px', borderRadius: '50%', flexShrink: 0,
                    background: t.swatch,
                    border: isDarkTheme(t.id) ? '2px solid rgba(0,0,0,0.3)' : '2px solid rgba(255,255,255,0.6)',
                  }}
                />
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <p style={{ fontSize: '0.8rem', color: 'var(--pk-text-secondary)', borderTop: '1px solid var(--pk-border)', paddingTop: '1rem', margin: 0 }}>
          Tout est enregistré dans votre navigateur, rien n'est envoyé sur un serveur.
        </p>
      </div>

      {/* ── Suppression ─────────────────────────────────────────────────── */}
      <div style={{ textAlign: 'center', paddingTop: '1rem', borderTop: '1px solid var(--pk-border)' }}>
        <button
          onClick={() => setShowDeleteModal(true)}
          style={{
            color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)',
            padding: '0.8rem 1.5rem', borderRadius: '12px', fontSize: '0.9rem', fontWeight: 600,
            background: 'transparent',
          }}
        >
          Supprimer mes données et ma progression
        </button>
      </div>

      {showDeleteModal && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem',
          }}
          onClick={() => setShowDeleteModal(false)}
        >
          <div
            className="glass-panel"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '450px', width: '100%', padding: '2.2rem', textAlign: 'center',
              border: '1px solid rgba(239, 68, 68, 0.3)', position: 'relative',
            }}
          >
            <button
              onClick={() => setShowDeleteModal(false)}
              aria-label="Fermer"
              style={{ position: 'absolute', top: '1rem', right: '1rem', color: 'var(--pk-text-secondary)' }}
            >
              <X size={20} />
            </button>

            <div
              style={{
                width: '60px', height: '60px', borderRadius: '50%', margin: '0 auto 1.3rem',
                background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <AlertTriangle size={30} />
            </div>

            <h2 style={{ fontSize: '1.6rem', marginBottom: '0.8rem' }}>Tout effacer ?</h2>
            <p style={{ color: 'var(--pk-text-secondary)', marginBottom: '1.8rem', lineHeight: 1.6 }}>
              Votre nom, vos {progress.xp} XP, votre série de {streak} jour{streak > 1 ? 's' : ''},
              vos {completedLessons.length} leçons validées et toutes vos révisions
              seront supprimés définitivement.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              <button
                onClick={() => { setShowDeleteModal(false); resetData(); }}
                style={{
                  padding: '0.95rem', borderRadius: '12px', background: '#ef4444', color: 'white',
                  fontWeight: 'bold', fontSize: '1.05rem',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                }}
              >
                <Trash2 size={18} /> Supprimer tout
              </button>
              <button
                onClick={() => setShowDeleteModal(false)}
                style={{
                  padding: '0.95rem', borderRadius: '12px', background: 'var(--pk-surface-solid)',
                  color: 'var(--pk-text-primary)', fontWeight: 600, fontSize: '1.05rem',
                  border: '1px solid var(--pk-border)',
                }}
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ─── Briques d'affichage ──────────────────────────────────────────────── */

const StatTile = ({
  icon, color, value, label, hint,
}: {
  icon: React.ReactNode; color: string; value: number | string; label: string; hint?: string;
}) => (
  <div className="glass-panel" style={{ textAlign: 'center', padding: '1.2rem 0.8rem' }}>
    <div style={{ color, marginBottom: '0.4rem', display: 'flex', justifyContent: 'center' }}>{icon}</div>
    <div style={{ fontSize: '1.6rem', fontWeight: 800, lineHeight: 1.1 }}>{value}</div>
    <div style={{ fontSize: '0.78rem', color: 'var(--pk-text-secondary)', marginTop: '0.2rem' }}>{label}</div>
    {hint && <div style={{ fontSize: '0.7rem', color: 'var(--pk-text-secondary)', opacity: 0.75 }}>{hint}</div>}
  </div>
);

const Bar = ({ label, value, total, color }: { label: string; value: number; total: number; color: string }) => {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
        <span>{label}</span>
        <span style={{ color: 'var(--pk-text-secondary)' }}>
          <strong style={{ color: 'var(--pk-text-primary)' }}>{value}</strong> / {total} · {pct} %
        </span>
      </div>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
};

const MasteryTile = ({ count, label, color }: { count: number; label: string; color: string }) => (
  <div style={{ textAlign: 'center', padding: '0.8rem 0.5rem', background: `${color}18`, borderRadius: '10px', border: `1px solid ${color}33` }}>
    <div style={{ fontSize: '1.3rem', fontWeight: 800, color }}>{count}</div>
    <div style={{ fontSize: '0.72rem', color: 'var(--pk-text-secondary)' }}>{label}</div>
  </div>
);

const Toggle = ({
  icon, label, hint, checked, onChange,
}: {
  icon: React.ReactNode; label: string; hint: string; checked: boolean; onChange: () => void;
}) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.7rem', minWidth: 0 }}>
      <span style={{ color: 'var(--pk-text-secondary)', marginTop: '0.15rem', flexShrink: 0 }}>{icon}</span>
      <div>
        <div>{label}</div>
        <div style={{ fontSize: '0.78rem', color: 'var(--pk-text-secondary)' }}>{hint}</div>
      </div>
    </div>
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      style={{
        width: '46px', height: '26px', borderRadius: '50px', flexShrink: 0,
        background: checked ? 'var(--pk-primary)' : 'var(--pk-surface-solid)',
        border: '1px solid var(--pk-border)', position: 'relative', transition: 'background 0.2s',
      }}
    >
      <span
        style={{
          position: 'absolute', top: '2px', left: checked ? '22px' : '2px',
          width: '20px', height: '20px', borderRadius: '50%', background: 'white',
          transition: 'left 0.2s ease', boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
        }}
      />
    </button>
  </div>
);

export default Profile;
