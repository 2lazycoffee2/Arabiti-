import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, Flag } from 'lucide-react';
import { ArabicText, MixedText } from '../components/ArabicText';
import SpeakButton from '../components/SpeakButton';
import { VowelContext } from '../components/vowels';
import { LESSONS, lessonsOf, loadLessons, loadedLessons } from '../data/course';
import type { LessonRef } from '../data/course';
import { LEVELS } from '../types/lesson';
import type { Lesson } from '../types/lesson';
import { splitTurns } from '../utils/dialogue';
import { hasAudio } from '../utils/speech';
import { safeGetJSON, safeSetJSON } from '../utils/storage';
import { reviewLines } from '../utils/reviewLines';
import './Review.css';

/* ──────────────────────────────────────────────────────────────────────────
   Relecture par un arabophone.

   La page n'est pas dans le menu : on en envoie le lien. Elle met à plat tout
   l'arabe d'une leçon, avec sa traduction et son enregistrement. Le relecteur
   signale ce qui cloche, écrit une remarque, puis copie le tout pour
   l'envoyer. Rien ne part tout seul : les remarques restent sur son appareil.
────────────────────────────────────────────────────────────────────────── */

const KEY = 'arabiti-relecture';

type Notes = {
  /** Remarques, par repère de ligne : « a1-07 · 12 ». */
  remarks: Record<string, { text: string; arabic: string }>;
  read: string[];
};

const load = (): Notes => {
  const saved = safeGetJSON<Partial<Notes>>(KEY, {});
  return { remarks: saved.remarks ?? {}, read: Array.isArray(saved.read) ? saved.read : [] };
};

const Review = () => {
  const [notes, setNotes] = useState<Notes>(load);
  const [openId, setOpenId] = useState<string | null>(null);
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  useEffect(() => { safeSetJSON(KEY, notes); }, [notes]);

  const remark = (key: string, arabic: string, text: string | null) => {
    setCopied(null);
    setNotes((n) => {
      const remarks = { ...n.remarks };
      if (text === null) delete remarks[key];
      else remarks[key] = { text, arabic };
      return { ...n, remarks };
    });
  };
  const markRead = (id: string) =>
    setNotes((n) => ({ ...n, read: n.read.includes(id) ? n.read.filter((x) => x !== id) : [...n.read, id] }));

  const count = Object.keys(notes.remarks).length;
  const report = () => [
    `Relecture d’Arabiti\u00A0: ${notes.read.length} leçon(s) relue(s), ${count} remarque(s).`,
    ...LESSONS.flatMap((l) => {
      const mine = Object.entries(notes.remarks).filter(([k]) => k.startsWith(`${l.id} `));
      return mine.length ? ['', `${l.id}, ${l.title}`, ...mine.map(([k, r]) => `- ${k.split('· ')[1]}. ${r.arabic}\n  ${r.text || '(à revoir)'}`)] : [];
    }),
  ].join('\n');

  const copy = () => {
    navigator.clipboard.writeText(report()).then(() => setCopied('yes'), () => setCopied('no'));
  };

  const open = LESSONS.find((l) => l.id === openId);
  return (
    <VowelContext.Provider value="always">
      <div className="review">
        {open ? (
          <LessonReview
            key={open.id}
            lesson={open}
            notes={notes}
            onRemark={remark}
            onRead={() => { markRead(open.id); setOpenId(null); window.scrollTo(0, 0); }}
            onBack={() => { setOpenId(null); window.scrollTo(0, 0); }}
          />
        ) : (
          <>
            <header>
              <h1>Relire Arabiti</h1>
              <p>
                Merci de prêter votre œil et votre oreille. Ces leçons enseignent l’arabe
                standard à des francophones, et n’ont encore été relues par aucun arabophone.
              </p>
              <ol className="review__steps">
                <li>Ouvrez une leçon, de préférence en commençant par A1.</li>
                <li>Lisez chaque ligne, écoutez-la, et touchez le drapeau si quelque chose cloche&nbsp;: une voyelle, un sens, une tournure peu naturelle, une prononciation.</li>
                <li>Revenez ici et copiez vos remarques pour les envoyer.</li>
              </ol>
            </header>

            <div className="panel review__report">
              <p><strong>{notes.read.length}</strong> leçon{notes.read.length > 1 ? 's' : ''} relue{notes.read.length > 1 ? 's' : ''} sur {LESSONS.length}, <strong>{count}</strong> remarque{count > 1 ? 's' : ''}.</p>
              <button type="button" className="btn btn--primary" disabled={!count && !notes.read.length} onClick={copy}>
                <Copy size={16} /> Copier mes remarques
              </button>
              {copied === 'yes' && <p role="status">Copié. Collez-les dans un message.</p>}
              {copied === 'no' && <textarea className="field" readOnly rows={8} value={report()} aria-label="Vos remarques, à copier" onFocus={(e) => e.target.select()} />}
            </div>

            {LEVELS.map((level) => (
              <section key={level}>
                <h2>{level}</h2>
                <ul className="unit__list">
                  {lessonsOf(level).map((l) => {
                    const mine = Object.keys(notes.remarks).filter((k) => k.startsWith(`${l.id} `)).length;
                    const read = notes.read.includes(l.id);
                    return (
                      <li key={l.id}>
                        <button type="button" className={`lesson-row review__row ${read ? 'is-done' : ''}`} onClick={() => { setOpenId(l.id); window.scrollTo(0, 0); }}>
                          <span className="lesson-row__num">{read ? <Check size={16} /> : l.number}</span>
                          <span className="lesson-row__text"><strong>{l.title}</strong></span>
                          {mine > 0 && <span className="lesson-row__score">{mine} remarque{mine > 1 ? 's' : ''}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </VowelContext.Provider>
  );
};

/* ─── Une leçon à plat ─────────────────────────────────────────────────── */

const LessonReview = ({ lesson, notes, onRemark, onRead, onBack }: {
  lesson: LessonRef;
  notes: Notes;
  onRemark: (key: string, arabic: string, text: string | null) => void;
  onRead: () => void;
  onBack: () => void;
}) => {
  const [lessons, setLessons] = useState<Lesson[] | undefined>(() => loadedLessons(lesson.level));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (lessons) return;
    let alive = true;
    loadLessons(lesson.level)
      .then((list) => { if (alive) setLessons(list); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [lesson.level, lessons]);

  const full = lessons?.find((l) => l.id === lesson.id);
  const lines = full ? reviewLines(full) : [];
  const read = notes.read.includes(lesson.id);

  return (
    <article>
      <button type="button" className="back" onClick={onBack}><ArrowLeft size={16} /> Toutes les leçons</button>
      <h1>{lesson.title}</h1>
      <p className="muted">{lesson.level}, leçon {lesson.number}. {lesson.description}</p>
      {failed && <p role="alert">La leçon n’a pas pu se charger. Vérifiez votre connexion et rechargez la page.</p>}

      {lines.map((line, i) => {
        const key = `${lesson.id} · ${i + 1}`;
        const note = notes.remarks[key];
        const first = i === 0 || lines[i - 1].part !== line.part;
        return (
          <div key={key}>
            {first && <h2>{line.part}</h2>}
            <div className={`review__line ${note ? 'is-flagged' : ''}`}>
              <span className="review__num tabular">{i + 1}</span>
              <div className="review__text">
                {line.arabic.map((piece, n) => (
                  <div key={n} className="review__piece" dir="rtl">
                    <div>
                      {splitTurns(piece).map((t, k) => <p key={k}><ArabicText size="1.45rem" noRoman>{t.text}</ArabicText></p>)}
                    </div>
                    {hasAudio(piece) && <SpeakButton text={piece} size="sm" />}
                  </div>
                ))}
                {line.french && <p className="review__fr"><MixedText>{line.french}</MixedText></p>}
              </div>
              <div className="review__tools">
                <button
                  type="button"
                  className="review__flag"
                  aria-pressed={Boolean(note)}
                  aria-label={note ? `Retirer la remarque de la ligne ${i + 1}` : `Signaler la ligne ${i + 1}`}
                  onClick={() => onRemark(key, line.arabic.map((a) => splitTurns(a).map((t) => t.text).join(' / ')).join(' ؛ '), note ? null : '')}
                >
                  <Flag size={16} />
                </button>
              </div>
              {note && (
                <textarea
                  className="field"
                  rows={2}
                  value={note.text}
                  placeholder="Que faut-il corriger ?"
                  aria-label={`Remarque sur la ligne ${i + 1}`}
                  onChange={(e) => onRemark(key, note.arabic, e.target.value)}
                />
              )}
            </div>
          </div>
        );
      })}

      {full && (
        <div className="lesson-end">
          <button type="button" className="btn btn--primary btn--lg" onClick={onRead}>
            <Check size={18} /> {read ? 'Marquer comme non relue' : 'J’ai relu cette leçon'}
          </button>
        </div>
      )}
    </article>
  );
};

export default Review;
