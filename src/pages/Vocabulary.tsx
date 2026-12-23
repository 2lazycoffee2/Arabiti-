import { useMemo, useState } from 'react';
import vocabData from '../data/vocabulary.json';
import expressionsData from '../data/expressions.json';
import synonymsData from '../data/synonyms.json';
import { Glyph } from '../components/glyphNames';
import type { GlyphName } from '../utils/glyphTable';
import { useAppContext } from '../context/AppContext';
import { BarChart3, Check, ChevronLeft, ChevronRight, Filter, Layers, Lightbulb, MessageSquare, PenLine, RotateCcw, Shuffle, Sparkles, Target, X } from 'lucide-react';
import { ArabicText } from '../components/ArabicText';
import SpeakButton from '../components/SpeakButton';
import ArabicKeyboard from '../components/ArabicKeyboard';
import { compareArabic, splitLetters } from '../utils/arabicCompare';
import { buildReviewQueue, masteryBreakdown, dueCount, MAX_BOX } from '../utils/progress';

/* ──────────────────────────────────────────────────────────────────────────
   Vocabulaire.

   La version précédente avait quatre onglets dont deux se recoupaient
   (« Par catégorie » et « Expand » montraient les mêmes cartes), parcourait
   les mots dans l'ordre du fichier, et appelait « acquis » un mot vu une
   seule fois. Ici : une file de révision espacée, un parcours libre par
   thème, et les expressions corrigées.
────────────────────────────────────────────────────────────────────────── */

type Word = {
  id: string;
  arabic: string;
  transliteration: string;
  translation: string;
  category: string;
  level: string;
};

const words = vocabData as Word[];
const categories = Array.from(new Set(words.map((w) => w.category))).sort((a, b) =>
  a.localeCompare(b, 'fr'),
);
const expressionCategories = Array.from(new Set(expressionsData.map((e) => e.category))).sort(
  (a, b) => a.localeCompare(b, 'fr'),
);

/* Chaque catégorie porte un pictogramme du jeu maison, pas un émoji :
   le dessin ne dépend plus du système et suit la couleur du texte. */
const CATEGORY_GLYPH: Record<string, GlyphName> = {
  Adjectifs: 'spark', Bases: 'brick', Boissons: 'cup', Couleurs: 'palette',
  Émotions: 'heart', Famille: 'family', Lieux: 'arch', Nature: 'leaf',
  Nombres: 'numbers', Nourriture: 'bowl', Objets: 'box', Personnes: 'people',
  Présentation: 'hand', Questions: 'question', Salutations: 'greet',
  Temps: 'hourglass', Transports: 'car', Verbes: 'verb', Vêtements: 'shirt',
};

type Tab = 'review' | 'write' | 'browse' | 'mastery' | 'expressions' | 'synonyms';

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'review', label: 'Révision', icon: <Sparkles size={16} /> },
  { id: 'write', label: 'Écriture', icon: <PenLine size={16} /> },
  { id: 'browse', label: 'Par thème', icon: <Layers size={16} /> },
  { id: 'mastery', label: 'Maîtrise', icon: <BarChart3 size={16} /> },
  { id: 'expressions', label: 'Expressions', icon: <MessageSquare size={16} /> },
  { id: 'synonyms', label: 'Nuances', icon: <Shuffle size={16} /> },
];

const Vocabulary = () => {
  const [tab, setTab] = useState<Tab>('review');

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 className="text-gradient" style={{ fontSize: 'clamp(1.8rem, 6vw, 2.4rem)' }}>Vocabulaire</h1>
        <p style={{ color: 'var(--pk-text-secondary)', fontSize: '1.05rem' }}>
          {words.length} mots et {expressionsData.length} expressions.
        </p>
      </div>

      <nav className="tabbar" role="tablist" aria-label="Sections du vocabulaire">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`tabbar__tab${tab === t.id ? ' is-active' : ''}`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      <div style={{ minHeight: '460px' }}>
        {tab === 'review' && <ReviewTab />}
        {tab === 'write' && <WriteTab />}
        {tab === 'browse' && <BrowseTab />}
        {tab === 'mastery' && <MasteryTab />}
        {tab === 'expressions' && <ExpressionsTab />}
        {tab === 'synonyms' && <SynonymsTab />}
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════════
   Onglet 1 — Révision espacée
══════════════════════════════════════════════════════════════════════ */

const ReviewTab = () => {
  const { progress, review } = useAppContext();
  const [category, setCategory] = useState('Tous');
  const [queue, setQueue] = useState<Word[] | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [session, setSession] = useState({ right: 0, wrong: 0 });

  const pool = useMemo(
    () => (category === 'Tous' ? words : words.filter((w) => w.category === category)),
    [category],
  );
  const poolIds = useMemo(() => pool.map((w) => w.id), [pool]);
  const due = dueCount(progress, 'vocab', poolIds);
  const neuf = masteryBreakdown(progress, 'vocab', poolIds).neuf;

  const start = () => {
    // La file place les mots en retard devant, puis introduit des nouveautés :
    // on revoit avant d'apprendre.
    const built = buildReviewQueue(progress, 'vocab', pool, 10);
    setQueue(built.length ? built : pool.slice(0, 10));
    setIndex(0);
    setRevealed(false);
    setSession({ right: 0, wrong: 0 });
  };

  const grade = (known: boolean) => {
    const word = queue?.[index];
    if (!word) return;
    review('vocab', word.id, known);
    setSession((s) => ({ right: s.right + (known ? 1 : 0), wrong: s.wrong + (known ? 0 : 1) }));
    setRevealed(false);
    setIndex((i) => i + 1);
  };

  /* ── Écran de démarrage ──────────────────────────────────────────── */
  if (!queue) {
    return (
      <div className="glass-panel" style={{ padding: 'clamp(1.5rem, 5vw, 2.5rem)', textAlign: 'center' }}>
        <Sparkles size={28} color="var(--pk-text-secondary)" style={{ marginBottom: '0.6rem' }} />
        <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Séance de révision</h2>
        <p style={{ color: 'var(--pk-text-secondary)', maxWidth: '460px', margin: '0 auto 1.5rem', lineHeight: 1.65 }}>
          Chaque mot revient à intervalle croissant : 1 jour, 3 jours, 1 semaine,
          puis 3 semaines. Si vous l'oubliez, il revient dès demain.
        </p>

        <CategoryFilter value={category} onChange={(c) => { setCategory(c); setQueue(null); }} />

        <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', margin: '1.5rem 0', flexWrap: 'wrap' }}>
          {/* Seul « à revoir » appelle une action : lui seul porte l'accent.
              Les deux autres sont du contexte et restent neutres. */}
          <Metric value={due} label="à revoir" color="var(--pk-primary-ink)" />
          <Metric value={neuf} label="jamais vus" color="var(--pk-text-primary)" />
          <Metric value={pool.length} label="dans ce thème" color="var(--pk-text-primary)" />
        </div>

        <button
          onClick={start}
          className="bg-gradient-primary"
          style={{ padding: '1rem 2.2rem', borderRadius: '50px', color: 'white', fontWeight: 'bold', fontSize: '1.05rem' }}
        >
          {due > 0 ? `Réviser ${due} mot${due > 1 ? 's' : ''}` : 'Découvrir de nouveaux mots'}
        </button>
      </div>
    );
  }

  /* ── Fin de séance ───────────────────────────────────────────────── */
  if (index >= queue.length) {
    const total = session.right + session.wrong;
    return (
      <div className="glass-panel" style={{ padding: '2.5rem 1.5rem', textAlign: 'center' }}>
        <Target size={30} color="var(--pk-text-secondary)" style={{ marginBottom: '0.7rem' }} />
        <h2 style={{ fontSize: '1.5rem', marginBottom: '0.6rem' }}>Séance terminée</h2>
        <p style={{ color: 'var(--pk-text-secondary)', marginBottom: '1.8rem' }}>
          {session.right} mot{session.right > 1 ? 's' : ''} retrouvé{session.right > 1 ? 's' : ''} sur {total}.
          {session.wrong > 0 && ` Les ${session.wrong} autre${session.wrong > 1 ? 's' : ''} reviendront demain.`}
        </p>
        <div style={{ display: 'flex', gap: '0.7rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button onClick={start} className="bg-gradient-primary" style={{ padding: '0.9rem 1.6rem', borderRadius: '12px', color: 'white', fontWeight: 'bold' }}>
            Nouvelle séance
          </button>
          <button onClick={() => setQueue(null)} className="action-btn" style={{ width: 'auto', padding: '0.9rem 1.6rem', borderRadius: '12px' }}>
            Changer de thème
          </button>
        </div>
      </div>
    );
  }

  /* ── Carte en cours ──────────────────────────────────────────────── */
  const word = queue[index];
  const box = progress.srs[`vocab:${word.id}`]?.box ?? 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.2rem' }}>
      <div style={{ width: '100%', maxWidth: '520px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.4rem', color: 'var(--pk-text-secondary)' }}>
          <span>Mot {index + 1} / {queue.length}</span>
          <span>
            <span style={{ color: 'var(--c-ok)' }}>{session.right} <Check size={13} /></span>
            {' · '}
            <span style={{ color: 'var(--c-danger)' }}>{session.wrong} <X size={13} /></span>
          </span>
        </div>
        <div className="progress-track" style={{ height: '5px' }}>
          <div className="progress-fill" style={{ width: `${(index / queue.length) * 100}%`, background: 'var(--pk-accent)' }} />
        </div>
      </div>

      <div
        className="glass-panel"
        style={{
          width: '100%', maxWidth: '520px', minHeight: '240px', padding: '2rem 1.5rem',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: '0.8rem', position: 'relative', textAlign: 'center',
        }}
      >
        <span
          style={{
            position: 'absolute', top: '0.9rem', right: '0.9rem', fontSize: '0.72rem',
            color: 'var(--pk-text-secondary)', background: 'var(--pk-surface-solid)',
            padding: '0.2rem 0.6rem', borderRadius: '50px',
          }}
        >
          <Glyph name={CATEGORY_GLYPH[word.category] ?? 'box'} size={16} /> {word.category}
        </span>
        <span
          style={{ position: 'absolute', top: '0.9rem', left: '0.9rem', fontSize: '0.72rem', color: 'var(--pk-text-secondary)' }}
          title={`Niveau de mémorisation : ${box} sur ${MAX_BOX}`}
        >
          {'●'.repeat(box)}{'○'.repeat(MAX_BOX - box)}
        </span>

        <ArabicText size="clamp(2.5rem, 10vw, 3.8rem)" color="var(--pk-primary)" block>{word.arabic}</ArabicText>

        <SpeakButton text={word.arabic} withSlow label={word.translation} />

        {revealed ? (
          <div className="animate-fade-in stack stack--1" style={{ alignItems: 'center' }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{word.translation}</div>
            <div className="roman-text" style={{ fontSize: '1rem' }}>{word.transliteration}</div>
          </div>
        ) : (
          <button
            onClick={() => setRevealed(true)}
            style={{ color: 'var(--pk-text-secondary)', fontSize: '0.88rem', textDecoration: 'underline', marginTop: '0.5rem' }}
          >
            Afficher la traduction
          </button>
        )}
      </div>

      {revealed ? (
        <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            onClick={() => grade(false)}
            style={{
              padding: '0.9rem 1.8rem', borderRadius: '10px', fontWeight: 'bold',
              background: 'rgba(239,68,68,0.15)', color: 'var(--c-danger)', border: '1px solid rgba(239,68,68,0.4)',
              display: 'flex', alignItems: 'center', gap: '0.5rem',
            }}
          >
            <X size={18} /> Je ne savais pas
          </button>
          <button
            onClick={() => grade(true)}
            style={{
              padding: '0.9rem 1.8rem', borderRadius: '10px', fontWeight: 'bold',
              background: 'rgba(16,185,129,0.15)', color: 'var(--c-ok)', border: '1px solid rgba(16,185,129,0.4)',
              display: 'flex', alignItems: 'center', gap: '0.5rem',
            }}
          >
            <Check size={18} /> Je savais
          </button>
        </div>
      ) : (
        <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.85rem', textAlign: 'center', maxWidth: '380px' }}>
          Essayez de vous rappeler le sens avant de retourner la carte — c'est
          l'effort de rappel qui fixe le mot.
        </p>
      )}
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════════
   Onglet — Écriture

   Tous les autres onglets testent la reconnaissance : on choisit parmi des
   propositions. Ici l'étudiant doit *produire* le mot, soit en assemblant
   ses lettres, soit en l'écrivant au clavier arabe. C'est la différence
   entre reconnaître un mot et savoir l'écrire.
══════════════════════════════════════════════════════════════════════ */

type WriteMode = 'build' | 'type';

const WriteTab = () => {
  const { progress, review } = useAppContext();
  const [mode, setMode] = useState<WriteMode>('build');
  const [category, setCategory] = useState('Tous');
  const [queue, setQueue] = useState<Word[] | null>(null);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState('');
  const [placed, setPlaced] = useState<number[]>([]);
  const [given, setGiven] = useState<string | null>(null);
  const [session, setSession] = useState({ right: 0, wrong: 0 });

  const pool = useMemo(
    () => (category === 'Tous' ? words : words.filter((w) => w.category === category)),
    [category],
  );

  const word = queue?.[index];
  // Les lettres sont mélangées une fois par mot, pas à chaque rendu.
  const tiles = useMemo(() => (word ? splitLetters(word.arabic) : []), [word]);
  const shuffledTiles = useMemo(() => {
    if (!word) return [];
    let state = word.id.split('').reduce((n, c) => n + c.charCodeAt(0), 0) * 7919;
    const rand = () => ((state = (state * 9301 + 49297) % 233280) / 233280);
    const out = [...tiles];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }, [tiles, word]);

  const built = placed.map((i) => shuffledTiles[i].full).join('');
  const answer = mode === 'build' ? built : draft;
  const verdict = given !== null && word ? compareArabic(given, word.arabic) : null;

  const start = () => {
    const built = buildReviewQueue(progress, 'vocab', pool, 8);
    setQueue(built.length ? built : pool.slice(0, 8));
    setIndex(0);
    setSession({ right: 0, wrong: 0 });
    reset();
  };

  const reset = () => { setDraft(''); setPlaced([]); setGiven(null); };

  const validate = () => {
    if (!word || !answer.trim()) return;
    const result = compareArabic(answer, word.arabic);
    setGiven(answer);
    review('vocab', word.id, result.accepted);
    setSession((s) => ({
      right: s.right + (result.accepted ? 1 : 0),
      wrong: s.wrong + (result.accepted ? 0 : 1),
    }));
  };

  const next = () => { setIndex((i) => i + 1); reset(); };

  /* ── Accueil ─────────────────────────────────────────────────────── */
  if (!queue) {
    return (
      <div className="glass-panel stack stack--4" style={{ padding: 'clamp(1.5rem, 5vw, 2.5rem)', textAlign: 'center' }}>
        <div
          style={{
            width: '66px', height: '66px', borderRadius: '50%', margin: '0 auto',
            background: 'color-mix(in srgb, var(--pk-primary) 18%, transparent)',
            color: 'var(--pk-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <PenLine size={30} />
        </div>
        <h2 style={{ margin: 0 }}>Écrire, pas seulement reconnaître</h2>
        <p className="muted" style={{ maxWidth: '480px', margin: '0 auto', lineHeight: 1.65 }}>
          Choisir la bonne réponse parmi quatre, c’est reconnaître. Ici vous
          produisez le mot vous-même. Les voyelles sont facultatives : c’est
          ainsi que l’arabe s’écrit en dehors des manuels.
        </p>

        <div className="segmented" style={{ margin: '0 auto' }}>
          {([['build', 'Assembler les lettres'], ['type', 'Écrire au clavier']] as const).map(([id, label]) => (
            <button key={id} aria-selected={mode === id} onClick={() => setMode(id)}>{label}</button>
          ))}
        </div>

        <CategoryFilter value={category} onChange={setCategory} />

        <button className="btn btn--primary btn--lg btn--pill" style={{ margin: '0 auto' }} onClick={start}>
          Commencer — {Math.min(8, pool.length)} mots
        </button>
      </div>
    );
  }

  /* ── Fin de séance ───────────────────────────────────────────────── */
  if (index >= queue.length) {
    const total = session.right + session.wrong;
    return (
      <div className="glass-panel stack stack--4" style={{ padding: '2.5rem 1.5rem', textAlign: 'center' }}>
        <PenLine size={30} color="var(--pk-text-secondary)" />
        <h2 style={{ margin: 0 }}>Séance terminée</h2>
        <p className="muted" style={{ margin: 0 }}>
          {session.right} mot{session.right > 1 ? 's' : ''} écrit{session.right > 1 ? 's' : ''} correctement sur {total}.
        </p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn btn--primary" onClick={start}>Nouvelle séance</button>
          <button className="btn btn--ghost" onClick={() => setQueue(null)}>Changer de réglages</button>
        </div>
      </div>
    );
  }

  if (!word) return null;

  /* ── Exercice en cours ───────────────────────────────────────────── */
  return (
    <div className="stack stack--4" style={{ maxWidth: '620px', margin: '0 auto' }}>
      <div>
        <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.85rem' }}>
          <span className="muted">Mot {index + 1} / {queue.length}</span>
          <span className="tabular">
            <span style={{ color: 'var(--c-ok)' }}>{session.right} <Check size={13} /></span>
            {' · '}
            <span style={{ color: 'var(--c-danger)' }}>{session.wrong} <X size={13} /></span>
          </span>
        </div>
        <div className="progress-track" style={{ height: '5px', marginTop: 'var(--sp-2)' }}>
          <div className="progress-fill" style={{ width: `${(index / queue.length) * 100}%`, background: 'var(--pk-primary)' }} />
        </div>
      </div>

      <div className="glass-panel stack stack--4">
        <div style={{ textAlign: 'center' }}>
          <div className="muted" style={{ fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {mode === 'build' ? `Assemblez ce mot — ${tiles.length} lettres` : 'Écrivez ce mot en arabe'}
          </div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, marginTop: 'var(--sp-2)' }}>{word.translation}</div>
          <div className="muted" style={{ fontSize: '0.86rem' }}>
            <Glyph name={CATEGORY_GLYPH[word.category] ?? 'box'} size={16} /> {word.category}
            {' · '}
            <span className="roman-text" style={{ fontSize: '0.95em' }}>{word.transliteration}</span>
          </div>
        </div>

        {given !== null ? (
          <div className="stack stack--3">
            <div className={`dropzone ${verdict!.accepted ? 'dropzone--right' : 'dropzone--wrong'}`}>
              <span className="arabic-text" style={{ fontSize: 'clamp(1.9rem, 7vw, 2.6rem)', color: 'var(--pk-text-primary)' }}>
                {given}
              </span>
            </div>

            <div className={`feedback ${verdict!.accepted ? (verdict!.note ? 'feedback--warn' : 'feedback--ok') : 'feedback--bad'}`}>
              <div
                className="feedback__head"
                style={{ color: verdict!.accepted ? (verdict!.note ? 'var(--c-warn)' : 'var(--c-ok)') : 'var(--c-danger)' }}
              >
                {verdict!.accepted ? <Check size={18} /> : <X size={18} />}
                {verdict!.level === 'exact' ? 'Parfait, voyelles comprises'
                  : verdict!.accepted ? 'Accepté' : 'Pas la bonne graphie'}
              </div>
              {verdict!.note && <div className="feedback__body"><span>{verdict!.note}</span></div>}
              {!verdict!.accepted && (
                <div className="feedback__body" style={{ flexDirection: 'column' }}>
                  <span className="muted" style={{ fontSize: '0.84rem' }}>La graphie attendue</span>
                  <div style={{ direction: 'rtl' }}>
                    <ArabicText size="2rem" forceRoman>{word.arabic}</ArabicText>
                  </div>
                </div>
              )}
            </div>

            <button className="btn btn--primary btn--block" onClick={next}>
              {index + 1 < queue.length ? 'Mot suivant →' : 'Voir mon résultat'}
            </button>
          </div>
        ) : mode === 'build' ? (
          <>
            <div className={`dropzone ${built ? 'dropzone--filled' : ''}`}>
              {built ? (
                <span className="arabic-text" style={{ fontSize: 'clamp(1.9rem, 7vw, 2.6rem)', color: 'var(--pk-text-primary)' }}>
                  {built}
                </span>
              ) : (
                <span className="muted" style={{ direction: 'ltr', fontSize: '0.9rem' }}>
                  Cliquez les lettres de droite à gauche…
                </span>
              )}
            </div>

            <div className="tiles">
              {shuffledTiles.map((tile, i) => (
                <button
                  key={i}
                  type="button"
                  className={`tile ${placed.includes(i) ? 'tile--used' : ''}`}
                  disabled={placed.includes(i)}
                  onClick={() => setPlaced((p) => [...p, i])}
                  aria-label={`Lettre ${tile.bare}`}
                >
                  {tile.bare}
                </button>
              ))}
            </div>

            <div className="row" style={{ justifyContent: 'center' }}>
              <button className="btn btn--ghost btn--sm" onClick={() => setPlaced([])} disabled={!placed.length}>
                <RotateCcw size={15} /> Recommencer
              </button>
              <button className="btn btn--primary" disabled={placed.length !== tiles.length} onClick={validate}>
                Valider
              </button>
            </div>
          </>
        ) : (
          <ArabicKeyboard value={draft} onChange={setDraft} onSubmit={validate} placeholder="Écrivez le mot en arabe…" />
        )}
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════════
   Onglet 2 — Parcours libre par thème
══════════════════════════════════════════════════════════════════════ */

const BrowseTab = () => {
  const { progress, setKnown } = useAppContext();
  const [open, setOpen] = useState<string | null>(categories[0] ?? null);
  const [shown, setShown] = useState<Set<string>>(new Set());

  const toggleShown = (id: string) =>
    setShown((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.95rem', margin: 0 }}>
        Dépliez un thème pour parcourir ses mots. La coche marque un mot comme
        déjà connu, ce qui le place directement au niveau le plus haut.
      </p>

      {categories.map((cat) => {
        const list = words.filter((w) => w.category === cat);
        const ids = list.map((w) => w.id);
        const { acquis } = masteryBreakdown(progress, 'vocab', ids);
        const isOpen = open === cat;

        return (
          <section key={cat} className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
            <div
              className="section-header"
              role="button"
              tabIndex={0}
              aria-expanded={isOpen}
              onClick={() => { setOpen(isOpen ? null : cat); setShown(new Set()); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(isOpen ? null : cat); }
              }}
              style={{ borderBottom: isOpen ? '1px solid var(--pk-border)' : 'none' }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2>
                  <span><Glyph name={CATEGORY_GLYPH[cat] ?? 'box'} size={16} /></span> {cat}
                  {acquis === list.length && <Check size={18} color="#10b981" />}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginTop: '0.45rem' }}>
                  <div className="progress-track" style={{ maxWidth: '180px', height: '5px' }}>
                    <div className="progress-fill" style={{ width: `${(acquis / list.length) * 100}%`, background: 'var(--pk-accent)' }} />
                  </div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--pk-text-secondary)', whiteSpace: 'nowrap' }}>
                    {acquis} / {list.length} mémorisés
                  </span>
                </div>
              </div>
              {isOpen ? <ChevronLeft size={22} style={{ transform: 'rotate(90deg)' }} color="var(--pk-text-secondary)" />
                : <ChevronRight size={22} style={{ transform: 'rotate(90deg)' }} color="var(--pk-text-secondary)" />}
            </div>

            {isOpen && (
              <div
                className="animate-fade-in"
                style={{
                  padding: '1.2rem', display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '0.8rem',
                }}
              >
                {list.map((word) => {
                  const box = progress.srs[`vocab:${word.id}`]?.box ?? 0;
                  const known = box >= MAX_BOX;
                  const visible = shown.has(word.id);
                  return (
                    <div
                      key={word.id}
                      style={{
                        padding: '1rem 0.9rem', borderRadius: '12px', textAlign: 'center',
                        background: 'var(--pk-surface-solid)',
                        border: `2px solid ${known ? '#10b981' : 'var(--pk-border)'}`,
                        position: 'relative', minHeight: '130px',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                      }}
                    >
                      <button
                        onClick={() => setKnown('vocab', word.id, !known)}
                        aria-label={known ? 'Retirer des mots connus' : 'Marquer comme connu'}
                        title={known ? 'Retirer des mots connus' : 'Marquer comme connu'}
                        style={{ position: 'absolute', top: '0.5rem', right: '0.5rem' }}
                      >
                        <Check size={20} color={known ? '#10b981' : 'var(--pk-text-secondary)'} opacity={known ? 1 : 0.3} />
                      </button>

                      <ArabicText size="2rem" color={known ? '#10b981' : 'var(--pk-primary)'} block>
                        {word.arabic}
                      </ArabicText>

                      {visible ? (
                        <span className="row" style={{ justifyContent: 'center', gap: '0.4rem' }}>
                          <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>{word.translation}</span>
                          <SpeakButton text={word.arabic} size="sm" label={word.translation} />
                        </span>
                      ) : (
                        <button
                          onClick={() => toggleShown(word.id)}
                          style={{ fontSize: '0.78rem', color: 'var(--pk-text-secondary)', textDecoration: 'underline' }}
                        >
                          voir le sens
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════════
   Onglet 3 — Tableau de maîtrise
══════════════════════════════════════════════════════════════════════ */

const MasteryTab = () => {
  const { progress } = useAppContext();
  const allIds = useMemo(() => words.map((w) => w.id), []);
  const global = masteryBreakdown(progress, 'vocab', allIds);
  const pct = Math.round((global.acquis / global.total) * 100);

  const levels = ['débutant', 'intermédiaire', 'avancé'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="glass-panel" style={{ textAlign: 'center', padding: '2rem 1.5rem' }}>
        <div style={{ fontSize: '3rem', fontWeight: 800, color: 'var(--pk-accent)', lineHeight: 1 }}>{pct} %</div>
        <p style={{ color: 'var(--pk-text-secondary)', marginTop: '0.5rem' }}>
          <strong style={{ color: 'var(--pk-text-primary)' }}>{global.acquis}</strong> mots mémorisés sur {global.total}
        </p>
        <div className="progress-track" style={{ maxWidth: '420px', margin: '1.2rem auto 0', height: '10px' }}>
          <div className="progress-fill" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#10b981,#34d399)' }} />
        </div>
      </div>

      {/* Par niveau */}
      <div className="glass-panel">
        <h3 style={{ margin: '0 0 1.2rem', fontSize: '1.05rem' }}>Par niveau</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          {levels.map((level) => {
            const ids = words.filter((w) => w.level === level).map((w) => w.id);
            const { acquis, total } = masteryBreakdown(progress, 'vocab', ids);
            return (
              <div key={level}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.35rem' }}>
                  <span style={{ textTransform: 'capitalize' }}>{level}</span>
                  <span style={{ color: 'var(--pk-text-secondary)' }}>{acquis} / {total}</span>
                </div>
                <div className="progress-track" style={{ height: '7px' }}>
                  <div
                    className="progress-fill"
                    style={{
                      width: `${total ? (acquis / total) * 100 : 0}%`,
                      background: level === 'débutant' ? '#22c55e' : level === 'intermédiaire' ? '#f59e0b' : '#ef4444',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Par thème */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '0.9rem' }}>
        {categories.map((cat) => {
          const ids = words.filter((w) => w.category === cat).map((w) => w.id);
          const { acquis, total } = masteryBreakdown(progress, 'vocab', ids);
          const p = total ? Math.round((acquis / total) * 100) : 0;
          return (
            <div key={cat} className="glass-panel" style={{ padding: '1.2rem', textAlign: 'center' }}>
              <div style={{ fontSize: '1.4rem', marginBottom: '0.3rem' }}><Glyph name={CATEGORY_GLYPH[cat] ?? 'box'} size={16} /></div>
              <h4 style={{ color: 'var(--pk-primary)', margin: '0 0 0.5rem', fontSize: '0.95rem' }}>{cat}</h4>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--pk-accent)' }}>{p} %</div>
              <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.82rem', margin: '0.2rem 0 0.7rem' }}>
                {acquis} / {total} mots
              </p>
              <div className="progress-track" style={{ height: '5px' }}>
                <div className="progress-fill" style={{ width: `${p}%`, background: 'linear-gradient(90deg,var(--pk-primary),var(--pk-secondary))' }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════════
   Onglet 4 — Expressions
══════════════════════════════════════════════════════════════════════ */

const ExpressionsTab = () => {
  const [category, setCategory] = useState('Toutes');
  const [index, setIndex] = useState(0);

  const list = useMemo(
    () => (category === 'Toutes' ? expressionsData : expressionsData.filter((e) => e.category === category)),
    [category],
  );
  const current = list[Math.min(index, list.length - 1)];

  const move = (delta: number) => setIndex((i) => (i + delta + list.length) % list.length);

  if (!current) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
        <span style={{ color: 'var(--pk-text-secondary)', display: 'flex', alignItems: 'center', gap: '0.35rem', marginRight: '0.3rem', fontSize: '0.88rem' }}>
          <Filter size={15} /> Filtre
        </span>
        {['Toutes', ...expressionCategories].map((c) => (
          <button
            key={c}
            onClick={() => { setCategory(c); setIndex(0); }}
            style={{
              padding: '0.3rem 0.85rem', borderRadius: '50px', fontSize: '0.82rem',
              border: `1px solid ${category === c ? 'var(--pk-primary)' : 'var(--pk-border)'}`,
              background: category === c ? 'var(--pk-primary)' : 'transparent',
              color: category === c ? 'white' : 'var(--pk-text-secondary)',
            }}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="glass-panel" style={{ padding: 'clamp(1.3rem, 4vw, 2rem)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <button onClick={() => move(-1)} className="action-btn" style={{ width: 'auto', padding: '0.5rem 0.8rem', borderRadius: '8px' }} aria-label="Expression précédente">
            <ChevronLeft size={18} />
          </button>
          <span style={{ fontSize: '0.9rem', color: 'var(--pk-text-secondary)' }}>
            {Math.min(index, list.length - 1) + 1} / {list.length}
          </span>
          <button onClick={() => move(1)} className="action-btn" style={{ width: 'auto', padding: '0.5rem 0.8rem', borderRadius: '8px' }} aria-label="Expression suivante">
            <ChevronRight size={18} />
          </button>
        </div>

        <div style={{ textAlign: 'center' }}>
          <ArabicText size="clamp(1.9rem, 7vw, 2.8rem)" color="var(--pk-primary)" block>{current.arabic}</ArabicText>
          <div className="row" style={{ justifyContent: 'center', marginTop: '0.7rem' }}>
            <SpeakButton text={current.arabic} withSlow label={current.translation} />
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, margin: '1rem 0 0.6rem' }}>{current.translation}</div>
          <span
            style={{
              display: 'inline-block', fontSize: '0.78rem', padding: '0.25rem 0.8rem',
              borderRadius: '50px', background: 'var(--pk-surface-solid)',
              border: '1px solid var(--pk-border)', color: 'var(--pk-text-secondary)',
            }}
          >
            {current.category}
          </span>
        </div>

        <p style={{ color: 'var(--pk-text-secondary)', lineHeight: 1.7, marginTop: '1.3rem', fontSize: '0.95rem' }}>
          {current.context}
        </p>

        {current.example && (
          <div
            style={{
              marginTop: '1.3rem', padding: '1.2rem', borderRadius: '12px',
              background: 'var(--pk-surface-solid)', border: '1px solid var(--pk-border)',
            }}
          >
            <div style={{ fontSize: '0.78rem', color: 'var(--pk-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.7rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Lightbulb size={14} /> En contexte
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', gap: '0.6rem' }}>
              <SpeakButton text={current.example} size="sm" />
              <ArabicText size="1.5rem" block>{current.example}</ArabicText>
            </div>
            {/* L'ancienne version réaffichait ici le texte arabe en guise de
                traduction, avec la romanisation de l'expression principale. */}
            <div style={{ fontSize: '0.97rem', color: 'var(--pk-text-primary)', marginTop: '0.8rem' }}>
              {current.exampleTranslation}
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <button
          onClick={() => setIndex(Math.floor(Math.random() * list.length))}
          className="bg-gradient-primary"
          style={{ padding: '0.9rem 1.8rem', borderRadius: '12px', color: 'white', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <RotateCcw size={18} /> Expression au hasard
        </button>
      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════════
   Onglet 5 — Nuances entre synonymes

   `synonyms.json` existait dans le projet mais n'était importé nulle part :
   dix familles de mots rédigées et jamais affichées.
══════════════════════════════════════════════════════════════════════ */

type SynonymGroup = {
  id: string;
  theme: string;
  words: string[];
  transliterations: string[];
  translations: string[];
};

const synonyms = synonymsData as SynonymGroup[];

const SynonymsTab = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
    <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.95rem', margin: 0, lineHeight: 1.65 }}>
      Là où le français se contente d'un mot, l'arabe en propose souvent
      plusieurs, chacun avec sa nuance. Le premier de chaque série est le terme
      général ; les suivants précisent l'intensité ou le registre.
    </p>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '1rem' }}>
      {synonyms.map((group) => (
        <div key={group.id} className="glass-panel" style={{ padding: '1.3rem' }}>
          <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', color: 'var(--pk-primary)' }}>
            {group.theme}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            {group.words.map((word, i) => (
              <div
                key={word}
                style={{
                  display: 'flex', alignItems: 'baseline', gap: '0.7rem', flexWrap: 'wrap',
                  paddingBottom: i < group.words.length - 1 ? '0.7rem' : 0,
                  borderBottom: i < group.words.length - 1 ? '1px solid var(--pk-border)' : 'none',
                }}
              >
                <ArabicText size="1.6rem">{word}</ArabicText>
                <span style={{ fontSize: '0.88rem', color: 'var(--pk-text-secondary)', flex: 1, minWidth: '120px' }}>
                  {group.translations[i]}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
);

/* ─── Briques partagées ────────────────────────────────────────────────── */

const CategoryFilter = ({ value, onChange }: { value: string; onChange: (c: string) => void }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'center', maxWidth: '620px', margin: '0 auto' }}>
    {['Tous', ...categories].map((cat) => (
      <button
        key={cat}
        onClick={() => onChange(cat)}
        style={{
          padding: '0.3rem 0.8rem', borderRadius: '50px', fontSize: '0.82rem',
          border: `1px solid ${value === cat ? 'var(--pk-primary)' : 'var(--pk-border)'}`,
          background: value === cat ? 'var(--pk-primary)' : 'transparent',
          color: value === cat ? 'white' : 'var(--pk-text-secondary)',
        }}
      >
        {cat}
      </button>
    ))}
  </div>
);

const Metric = ({ value, label, color }: { value: number; label: string; color: string }) => (
  <div style={{ textAlign: 'center' }}>
    <div style={{ fontSize: '1.7rem', fontWeight: 800, color }}>{value}</div>
    <div style={{ fontSize: '0.78rem', color: 'var(--pk-text-secondary)' }}>{label}</div>
  </div>
);

export default Vocabulary;
