import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Download, Upload } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import SpeakButton from '../components/SpeakButton';
import { Glyph } from '../components/glyphNames';
import vocabulary from '../data/vocabulary.json';
import verbs from '../data/verbs.json';
import alphabet from '../data/alphabet.json';
import stories from '../data/stories.json';
import { SECTIONS } from '../data/exams';
import { LESSONS, lessonsOf } from '../data/course';
import { LEVELS } from '../types/lesson';
import type { SectionId } from '../types/exam';
import { computeBadges, isUnlocked } from '../utils/badges';
import {
  activeDays, activityCalendar, currentStreak, longestStreak, masteryBreakdown,
} from '../utils/progress';
import { VOICES } from '../utils/speech';
import type { Theme } from '../utils/theme';
import { describeBackup, makeBackup, readBackup } from '../utils/backup';
import type { Backup } from '../utils/backup';
import { safeGetItem, safeSetItem } from '../utils/storage';
import { dayKey } from '../utils/progress';
import './Profile.css';

const THEMES: { id: Theme; label: string; tone: string }[] = [
  { id: 'light', label: 'Papier', tone: '#3a63a3' },
  { id: 'dark', label: 'Encre', tone: '#456eb0' },
  { id: 'pink-light', label: 'Terre claire', tone: '#8a5c24' },
  { id: 'pink', label: 'Terre sombre', tone: '#96632c' },
  { id: 'green-light', label: 'Olive claire', tone: '#3a6544' },
  { id: 'green-dark', label: 'Olive sombre', tone: '#44784f' },
];

const vocabIds = vocabulary.map((w) => w.id);
const verbIds = verbs.map((v) => v.id);
const letterIds = alphabet.filter((l) => l.category === 'lettres').map((l) => l.id);
const storyIds = stories.map((s) => s.id);

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;

const formatDay = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
};

const Profile = () => {
  const { userName, setUserName, progress, completedLessons } = useAppContext();
  const streak = currentStreak(progress);
  const best = longestStreak(progress);
  const minutes = Math.round(progress.studySeconds / 60);
  const badges = useMemo(() => computeBadges(progress, { letterIds, vocabIds, verbIds, storyIds }), [progress]);

  return (
    <div className="animate-fade-in profile">
      <header>
        <h1>{userName ? userName : 'Votre progression'}</h1>
        <label className="profile__name">
          <span>Votre prénom</span>
          <input className="field" value={userName} onChange={(e) => setUserName(e.target.value)} placeholder="Facultatif" maxLength={30} />
        </label>
      </header>

      <dl className="figures">
        <div><dt>Jours d’affilée</dt><dd>{streak}{best > streak && <small>record&nbsp;: {best}</small>}</dd></div>
        <div><dt>Jours travaillés</dt><dd>{activeDays(progress)}</dd></div>
        <div><dt>Temps d’étude</dt><dd>{minutes < 120 ? `${minutes} min` : `${Math.round(minutes / 60)} h`}</dd></div>
        <div><dt>Points</dt><dd>{progress.xp.toLocaleString('fr-FR')}</dd></div>
      </dl>

      <Calendar />

      <section>
        <h2>Niveaux</h2>
        <ul className="levels">
          {LEVELS.map((level) => {
            const list = lessonsOf(level);
            const done = list.filter((l) => completedLessons.includes(l.id)).length;
            const exam = progress.exams[level];
            const last = exam?.attempts.at(-1);
            return (
              <li key={level}>
                <strong>{level}</strong>
                <div>
                  <span className="ex-run__bar"><i style={{ width: `${(done / list.length) * 100}%` }} /></span>
                  <p>
                    {done} leçon{done > 1 ? 's' : ''} sur {list.length}
                    {exam?.passedAt
                      ? <span className="is-ok"><Check size={15} /> examen réussi le {formatDay(exam.passedAt)}</span>
                      : <Link to={`/examen/${level.toLowerCase()}`}>{exam ? 'repasser l’examen' : 'passer l’examen'}</Link>}
                  </p>
                  {last && (
                    <ul className="levels__skills">
                      {(Object.entries(last.sections) as [SectionId, number][]).map(([id, percent]) => (
                        <li key={id}>{SECTIONS[id].name} <b className="tabular">{percent}&#8239;%</b></li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2>Mémoire</h2>
        <Memory label="Mots" unit="mot" ids={vocabIds} domain="vocab" />
        <Memory label="Verbes" unit="verbe" ids={verbIds} domain="verb" />
        <Memory label="Lettres" unit="lettre" ids={letterIds} domain="letter" />
        <p className="muted profile__hint">
          Un élément est mémorisé quand vous l’avez retrouvé quatre fois à des
          intervalles croissants, sur un mois environ.
        </p>
      </section>

      <section>
        <h2>Badges <small>{badges.filter(isUnlocked).length} sur {badges.length}</small></h2>
        <ul className="badges">
          {badges.map((b) => (
            <li key={b.id} className={isUnlocked(b) ? 'is-done' : ''}>
              <Glyph name={b.icon} size={26} />
              <div>
                <strong>{b.title}</strong>
                <span>{b.desc}</span>
                {!isUnlocked(b) && b.target > 1 && <span className="tabular">{b.current} / {b.target}</span>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Backups />
      <Settings />
      <Danger lessons={completedLessons.length} />
    </div>
  );
};

/* ─── Activité ─────────────────────────────────────────────────────────── */

const Calendar = () => {
  const { progress } = useAppContext();
  const days = activityCalendar(progress, 35);
  const max = Math.max(1, ...days.map((d) => d.xp));
  return (
    <section>
      <h2>Cinq dernières semaines</h2>
      <ol className="calendar">
        {days.map(({ day, xp }) => (
          <li
            key={day}
            title={`${formatDay(day)}\u00A0: ${plural(xp, 'point')}`}
            style={xp ? { background: `color-mix(in srgb, var(--pk-primary) ${25 + Math.round((xp / max) * 75)}%, transparent)` } : undefined}
          />
        ))}
      </ol>
    </section>
  );
};

/* ─── Mémoire ──────────────────────────────────────────────────────────── */

const Memory = ({ label, unit, ids, domain }: { label: string; unit: string; ids: string[]; domain: 'vocab' | 'verb' | 'letter' }) => {
  const { progress } = useAppContext();
  const { acquis, enCours, fragile, neuf, total } = masteryBreakdown(progress, domain, ids);
  const parts = [
    { key: 'acquis', n: acquis, name: 'mémorisés' },
    { key: 'encours', n: enCours, name: 'en bonne voie' },
    { key: 'fragile', n: fragile, name: 'fragiles' },
  ];
  return (
    <div className="memory">
      <div className="memory__head">
        <strong>{label}</strong>
        <span>{plural(total - neuf, unit)} rencontré{total - neuf > 1 ? 's' : ''} sur {total.toLocaleString('fr-FR')}</span>
      </div>
      <div className="memory__bar" role="img" aria-label={parts.map((p) => `${p.n} ${p.name}`).join(', ')}>
        {parts.map((p) => <i key={p.key} className={`is-${p.key}`} style={{ width: `${(p.n / total) * 100}%` }} />)}
      </div>
      <p className="memory__legend">
        {parts.map((p) => <span key={p.key}><i className={`is-${p.key}`} /> {p.n} {p.name}</span>)}
      </p>
    </div>
  );
};

/* ─── Sauvegarde ───────────────────────────────────────────────────────── */

const LAST_BACKUP = 'arabiti-derniere-sauvegarde';

const Backups = () => {
  const { progress, userName, restore } = useAppContext();
  const dialog = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<Backup | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [last, setLast] = useState(() => safeGetItem(LAST_BACKUP));

  const save = async () => {
    const name = `arabiti-${dayKey()}.json`;
    const file = new File([JSON.stringify(makeBackup(progress, userName))], name, { type: 'application/json' });
    // Demande au navigateur de ne pas effacer ces données faute de place.
    void navigator.storage?.persist?.().catch(() => false);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    const today = dayKey();
    safeSetItem(LAST_BACKUP, today);
    setLast(today);
    setMessage(`Fichier « ${name} » enregistré. Envoyez-le-vous, ou gardez-le dans un espace en ligne.`);
  };

  const open = async (file: File | undefined) => {
    if (!file) return;
    const backup = readBackup(await file.text().catch(() => ''));
    if (!backup) {
      setMessage('Ce fichier n’est pas une sauvegarde d’Arabiti. Votre progression n’a pas changé.');
      return;
    }
    setMessage(null);
    setFound(backup);
    dialog.current?.showModal();
  };

  const content = found && describeBackup(found);
  return (
    <section>
      <h2>Sauvegarde</h2>
      <p className="muted backup__intro">
        Votre progression n’existe que dans ce navigateur. Un fichier la met à
        l’abri, et permet de la retrouver sur un autre appareil.
        {last && ` Dernière sauvegarde\u00A0: ${formatDay(last)}.`}
      </p>
      <div className="backup__actions">
        <button type="button" className="btn btn--primary" onClick={() => void save()}>
          <Download size={17} /> Sauvegarder
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => picker.current?.click()}>
          <Upload size={17} /> Reprendre une sauvegarde
        </button>
        <input
          ref={picker}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ''; }}
        />
      </div>
      {message && <p className="backup__message" role="status">{message}</p>}

      <dialog ref={dialog} className="dialog" onClose={() => setFound(null)} aria-labelledby="backup-title">
        {found && content && (
          <>
            <h2 id="backup-title">Reprendre cette sauvegarde&#8239;?</h2>
            <p>
              {found.name && `${found.name}, le `}{found.name ? formatDay(found.at) : `Fichier du ${formatDay(found.at)}`}&nbsp;:{' '}
              {plural(content.lessons, 'leçon validée', 'leçons validées')}, {plural(content.words, 'mot')} en
              révision, {plural(content.days, 'jour')} de travail.
            </p>
            <p>Elle s’ajoute à ce que vous avez déjà ici. Le meilleur des deux est gardé, rien n’est perdu.</p>
            <div className="dialog__actions">
              <button type="button" className="btn btn--ghost" onClick={() => dialog.current?.close()}>Annuler</button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  restore(found);
                  dialog.current?.close();
                  setMessage('Sauvegarde reprise. Votre progression est à jour.');
                }}
              >
                Reprendre
              </button>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
};

/* ─── Réglages ─────────────────────────────────────────────────────────── */

const Settings = () => {
  const {
    showTashkeel, setShowTashkeel, showRomanization, setShowRomanization,
    voiceId, setVoiceId, theme, setTheme,
  } = useAppContext();
  return (
    <section className="settings">
      <h2>Réglages</h2>
      <label className="switch">
        <input type="checkbox" checked={showTashkeel} onChange={(e) => setShowTashkeel(e.target.checked)} />
        <span>Afficher les voyelles<small>Dans le cours, le lexique et les histoires. Les exercices les montrent toujours.</small></span>
      </label>
      <label className="switch">
        <input type="checkbox" checked={showRomanization} onChange={(e) => setShowRomanization(e.target.checked)} />
        <span>Afficher la prononciation en lettres latines<small>Utile les premiers jours. Au-delà, elle empêche de lire l’arabe.</small></span>
      </label>

      <fieldset>
        <legend>Voix</legend>
        {VOICES.map((v) => (
          <div key={v.id} className="voice">
            <label>
              <input type="radio" name="voice" checked={voiceId === v.id} onChange={() => setVoiceId(v.id)} />
              <span>{v.label}<small>{v.gender}</small></span>
            </label>
            <SpeakButton text="مَرْحَبًا، كَيْفَ حَالُكَ؟" voice={v.id} size="sm" label={`la voix de ${v.label}`} />
          </div>
        ))}
      </fieldset>

      <fieldset>
        <legend>Apparence</legend>
        <div className="tones">
          {THEMES.map((t) => (
            <label key={t.id} className={theme === t.id ? 'is-on' : ''}>
              <input type="radio" name="theme" className="sr-only" checked={theme === t.id} onChange={() => setTheme(t.id)} />
              <i style={{ background: t.tone }} /> {t.label}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="muted profile__hint">Tout est enregistré dans ce navigateur. Rien n’est envoyé sur un serveur.</p>
    </section>
  );
};

/* ─── Remise à zéro ────────────────────────────────────────────────────── */

const Danger = ({ lessons }: { lessons: number }) => {
  const { resetData } = useAppContext();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn--danger profile__reset" onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
        Effacer ma progression
      </button>
      <dialog ref={dialog} className="dialog" onClose={() => setOpen(false)} aria-labelledby="reset-title">
        {open && (
          <>
            <h2 id="reset-title">Tout effacer&#8239;?</h2>
            <p>
              {lessons > 0 ? `Vos ${lessons} leçon${lessons > 1 ? 's' : ''} validée${lessons > 1 ? 's' : ''} sur ${LESSONS.length}, vos` : 'Vos'} révisions,
              vos examens et votre prénom seront supprimés. C’est définitif.
            </p>
            <div className="dialog__actions">
              <button type="button" className="btn btn--ghost" onClick={() => dialog.current?.close()}>Annuler</button>
              <button type="button" className="btn btn--danger" onClick={resetData}>Tout effacer</button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
};

export default Profile;
