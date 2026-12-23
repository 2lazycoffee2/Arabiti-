import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import AlphabetGames from '../components/AlphabetGames';
import { ArabicText } from '../components/ArabicText';
import { Diacritic } from '../components/Diacritic';
import SpeakButton from '../components/SpeakButton';
import { VowelContext } from '../components/vowels';
import data from '../data/alphabet.json';
import type { AlphabetEntry } from '../types/alphabet';
import { MARKS, PORTEUR } from '../utils/diacritics';
import { romanNote } from '../utils/romanNotes';
import { MAX_BOX, srsKey } from '../utils/progress';
import './Alphabet.css';

const entries = data as AlphabetEntry[];

const GROUPS: { id: AlphabetEntry['category']; label: string; intro: string }[] = [
  { id: 'lettres', label: 'Lettres', intro: 'Les 28 lettres, dans l’ordre, et la hamza.' },
  { id: 'signes', label: 'Voyelles et signes', intro: 'Ils se posent sur une consonne, représentée ici par un cercle pointillé.' },
  { id: 'longues', label: 'Voyelles longues', intro: 'Une voyelle brève suivie de sa lettre\u00A0: le son dure deux fois plus longtemps.' },
  { id: 'speciales', label: 'Graphies à connaître', intro: 'Quatre dessins qui ne sont pas des lettres de plus, mais qu’on croise partout.' },
];

/** Elles ne s'attachent jamais à la lettre suivante. */
const REBELS = new Set(['alif', 'daal', 'thaal', 'raa', 'zaay', 'waaw']);
const FORM_LABELS = ['Isolée', 'Au début', 'Au milieu', 'À la fin'];

/** La lettre, ou le signe sur son cercle porteur. */
const Mark = ({ entry, size }: { entry: AlphabetEntry; size: 'md' | 'lg' }) =>
  entry.category === 'signes'
    ? <Diacritic mark={entry.letter.replace(PORTEUR, '')} size={size} />
    : <ArabicText size={size === 'lg' ? '5.5rem' : '2.1rem'} noRoman>{entry.letter}</ArabicText>;

const Alphabet = () => {
  const { progress } = useAppContext();
  const [view, setView] = useState<'table' | 'games'>('table');
  const [group, setGroup] = useState<AlphabetEntry['category']>('lettres');
  const list = entries.filter((e) => e.category === group);
  const [selectedId, setSelectedId] = useState('baa');
  const selected = list.find((e) => e.id === selectedId) ?? list[0];
  const note = romanNote(selected.roman);
  // Un tanwīn, c'est deux fois le signe simple, que les polices soudent.
  const doubled = MARKS[selected.letter.replace(PORTEUR, '')]?.double;

  return (
    <VowelContext.Provider value="always">
      <div className="animate-fade-in alphabet">
        <header className="page-head">
          <div>
            <h1 className="page-head__title">Alphabet</h1>
            <p className="page-head__sub">
              Un aide-mémoire à garder sous la main. Pour apprendre à lire pas à pas,
              suivez les <Link to="/lessons?niveau=A1">dix premières leçons</Link>.
            </p>
          </div>
          <div className="segmented" role="tablist" aria-label="Affichage">
            <button role="tab" aria-selected={view === 'table'} onClick={() => setView('table')}>Tableau</button>
            <button role="tab" aria-selected={view === 'games'} onClick={() => setView('games')}>S’entraîner</button>
          </div>
        </header>

        {view === 'games' ? <AlphabetGames letters={entries.filter((e) => e.category === 'lettres')} /> : (
          <>
            <nav className="tabbar" role="tablist" aria-label="Familles de signes">
              {GROUPS.map((g) => (
                <button key={g.id} role="tab" aria-selected={g.id === group} className={`tabbar__tab ${g.id === group ? 'is-active' : ''}`} onClick={() => setGroup(g.id)}>
                  {g.label}
                </button>
              ))}
            </nav>
            <p className="muted alphabet__intro">{GROUPS.find((g) => g.id === group)!.intro}</p>

            <div className="alphabet__layout">
              <section className="panel letter" aria-live="polite">
                <div className="letter__glyph"><Mark entry={selected} size="lg" /></div>
                <div className="letter__name">
                  <h2>{selected.name}</h2>
                  <SpeakButton text={selected.nameArabic} withSlow label={selected.name} />
                </div>
                <p className="letter__sound">
                  {selected.sound}
                  <span>noté <b className="roman-text">{selected.roman}</b></span>
                </p>
                <p>{selected.how}</p>
                {doubled && (
                  <p className="letter__double">
                    <Diacritic mark={doubled} /> <span aria-hidden="true">+</span> <Diacritic mark={doubled} />
                    <span aria-hidden="true">=</span> <Diacritic mark={selected.letter.replace(PORTEUR, '')} />
                  </p>
                )}
                {note && <p className="letter__note"><strong>{note.titre}</strong>&nbsp;: {note.detail}</p>}

                {selected.forms && (
                  <dl className="letter__forms">
                    {selected.forms.map((form, i) => (
                      <div key={i}>
                        <dd><ArabicText size="1.7rem" noRoman>{form}</ArabicText></dd>
                        <dt>{FORM_LABELS[i]}</dt>
                      </div>
                    )).reverse()}
                  </dl>
                )}
                {REBELS.has(selected.id) && (
                  <p className="letter__note">
                    Lettre rebelle&nbsp;: elle ne s’attache jamais à la suivante, qui repart
                    comme en début de mot.
                  </p>
                )}

                <p className="letter__example">
                  <SpeakButton text={selected.example.arabic} size="sm" label={selected.example.translation} />
                  <ArabicText size="1.5rem">{selected.example.arabic}</ArabicText>
                  <span>{selected.example.translation}</span>
                </p>
              </section>

              <ul className={`letters ${group === 'lettres' ? '' : 'letters--wide'}`} dir="rtl">
                {list.map((e) => {
                  const box = progress.srs[srsKey('letter', e.id)]?.box ?? 0;
                  return (
                    <li key={e.id}>
                      <button
                        type="button"
                        className={e.id === selected.id ? 'is-on' : ''}
                        aria-pressed={e.id === selected.id}
                        onClick={() => setSelectedId(e.id)}
                      >
                        <Mark entry={e} size="md" />
                        <span dir="ltr">{e.name}</span>
                        {box >= MAX_BOX && <i title="Mémorisée" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </>
        )}
      </div>
    </VowelContext.Provider>
  );
};

export default Alphabet;
