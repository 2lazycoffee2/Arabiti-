import { useMemo, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { ArrowRight, Eraser, Play } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import SpeakButton from './SpeakButton';
import raw from '../data/strokes.json';
import { gradeTrace } from '../utils/trace';
import type { LetterModel, Point, TraceVerdict } from '../utils/trace';
import type { AlphabetEntry } from '../types/alphabet';
import './LetterTrace.css';

const MODELS = raw as unknown as Record<string, LetterModel>;

const toPath = (points: Point[]) =>
  points.length === 1
    // Un simple appui doit laisser une trace visible.
    ? `M${points[0][0]} ${points[0][1]}h.01`
    : `M${points.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}`;

/** Début et durée de chaque trait de la démonstration : la vitesse du geste
 *  reste la même d'une lettre à l'autre. */
const timingOf = (strokes: Point[][]) => {
  const duration = strokes.map((s) => Math.max(0.5, s.length * 0.032));
  return duration.map((d, i) => ({
    start: duration.slice(0, i).reduce((sum, x) => sum + x + 0.2, 0),
    duration: d,
  }));
};

/** Une lettre à tracer au doigt ou à la souris, avec puis sans son modèle. */
const LetterTrace = ({ letters, selectedId, onSelect }: {
  letters: AlphabetEntry[];
  selectedId: string;
  onSelect: (id: string) => void;
}) => {
  const { progress, submitTrace } = useAppContext();
  const [free, setFree] = useState(false);
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [verdict, setVerdict] = useState<TraceVerdict | null>(null);
  /** Change à chaque démonstration, pour relancer l'animation. */
  const [demo, setDemo] = useState(0);
  const sheet = useRef<SVGSVGElement>(null);
  const pen = useRef<number | null>(null);

  const index = Math.max(0, letters.findIndex((l) => l.id === selectedId));
  const letter = letters[index];
  const model = MODELS[letter.id];
  const done = letters.filter((l) => progress.traced.includes(l.id)).length;

  const clear = () => { setStrokes([]); setVerdict(null); setDemo(0); };
  const go = (id: string) => { clear(); onSelect(id); };

  const at = (e: { clientX: number; clientY: number }): Point => {
    const box = sheet.current!.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * 100, ((e.clientY - box.top) / box.height) * 100];
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (verdict || pen.current !== null || e.button !== 0) return;
    pen.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = at(e);
    setDemo(0);
    setStrokes((s) => [...s, [p]]);
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (pen.current !== e.pointerId) return;
    const native = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const points = (native.length ? native : [e]).map(at);
    setStrokes((s) => [...s.slice(0, -1), [...s[s.length - 1], ...points]]);
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (pen.current === e.pointerId) pen.current = null;
  };

  const check = () => {
    const result = gradeTrace(model, strokes, free, MODELS);
    setVerdict(result);
    if (result.ok && free) submitTrace(letter.id);
  };

  const timing = useMemo(() => timingOf(model.strokes), [model]);
  const last = timing[timing.length - 1];

  const lookalike = letters.find((l) => l.id === verdict?.lookalike);
  const guided = !free || verdict !== null;
  const shown = verdict ? verdict.ink : strokes;

  return (
    <section className="trace">
      <div className="segmented" role="tablist" aria-label="Façon de tracer">
        <button role="tab" aria-selected={!free} onClick={() => { clear(); setFree(false); }}>Avec le modèle</button>
        <button role="tab" aria-selected={free} onClick={() => { clear(); setFree(true); }}>De mémoire</button>
      </div>

      <div className="trace__head">
        <p>
          <strong>{letter.name}</strong> {letter.sound}
          <small>{free ? 'Tracez-la sans modèle, à la taille que vous voulez.' : 'Partez du repère vert et suivez la ligne. Les points viennent à la fin.'}</small>
        </p>
        <SpeakButton key={letter.id} text={letter.nameArabic} label={letter.name} />
      </div>

      <svg
        ref={sheet}
        className={`trace__sheet ${verdict ? (verdict.ok ? 'is-right' : 'is-wrong') : ''}`}
        viewBox="0 0 100 100"
        role="img"
        aria-label={`Feuille pour tracer la lettre ${letter.name}`}
        data-session={strokes.length > 0 || undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {guided && <path className="trace__model" d={model.d} />}
        {guided && !verdict && demo === 0 && (
          <>
            {model.strokes.map((s, i) => <path key={i} className="trace__line" d={toPath(s)} />)}
            {model.strokes.map((s, i) => (
              <g key={i} className="trace__start">
                <circle cx={s[0][0]} cy={s[0][1]} r="3.4" />
                {model.strokes.length > 1 && <text x={s[0][0]} y={s[0][1] + 1.5}>{i + 1}</text>}
              </g>
            ))}
          </>
        )}
        {demo > 0 && (
          <g key={demo} className="trace__demo">
            {model.strokes.map((s, i) => (
              <path key={i} d={toPath(s)} pathLength={1} style={{ animationDelay: `${timing[i].start}s`, animationDuration: `${timing[i].duration}s` }} />
            ))}
            {model.dots.map((d, i) => (
              <circle key={i} cx={d[0]} cy={d[1]} r="4" style={{ animationDelay: `${last.start + last.duration + 0.2 + i * 0.3}s` }} />
            ))}
          </g>
        )}
        {shown.map((s, i) => <path key={i} className="trace__ink" d={toPath(s)} />)}
      </svg>

      {verdict ? (
        <>
          <p className={`ex-feedback ${verdict.ok ? 'is-right' : 'is-wrong'} trace__verdict`} role="status">
            {verdict.message}
            {lookalike && <> C’est la forme de <span className="arabic-text" lang="ar">{lookalike.letter}</span>, {lookalike.name}.</>}
          </p>
          <div className="trace__actions">
            <button type="button" className={`btn ${verdict.ok ? 'btn--ghost' : 'btn--primary'}`} onClick={clear}>Recommencer</button>
            {verdict.ok && !free && (
              <button type="button" className="btn btn--primary" onClick={() => { clear(); setFree(true); }}>La tracer de mémoire</button>
            )}
            {verdict.ok && free && (
              <button type="button" className="btn btn--primary" onClick={() => go(letters[(index + 1) % letters.length].id)}>
                Lettre suivante <ArrowRight size={17} />
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="trace__actions">
          {!free && (
            <button type="button" className="btn btn--ghost" onClick={() => { setStrokes([]); setDemo((d) => d + 1); }}>
              <Play size={16} /> Voir le geste
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={clear} disabled={!strokes.length}>
            <Eraser size={16} /> Effacer
          </button>
          <button type="button" className="btn btn--primary" onClick={check} disabled={!strokes.length}>Vérifier</button>
        </div>
      )}

      <ul className="trace__letters" dir="rtl" aria-label="Choisir une lettre">
        {letters.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              className={`${l.id === letter.id ? 'is-on' : ''} ${progress.traced.includes(l.id) ? 'is-done' : ''}`}
              aria-pressed={l.id === letter.id}
              aria-label={`${l.name}${progress.traced.includes(l.id) ? ', déjà tracée de mémoire' : ''}`}
              onClick={() => go(l.id)}
            >
              <span className="arabic-text" lang="ar">{l.letter}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="muted trace__count">{done} lettre{done > 1 ? 's' : ''} sur {letters.length} tracée{done > 1 ? 's' : ''} de mémoire.</p>
    </section>
  );
};

export default LetterTrace;
