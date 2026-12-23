import { useMemo, useState } from 'react';
import alphabetData from '../data/alphabet.json';
import AlphabetGames from '../components/AlphabetGames';
import { romanNote } from '../utils/romanNotes';
import { MARKS, PORTEUR } from '../utils/diacritics';
import { ArabicText } from '../components/ArabicText';
import { Info } from 'lucide-react';
import SpeakButton from '../components/SpeakButton';
import type { AlphabetEntry } from '../types/alphabet';


const data = alphabetData as AlphabetEntry[];

/** Lettres qui ne s'attachent pas à la suivante (ا د ذ ر ز و). */
const NON_CONNECTORS = new Set(['alif', 'daal', 'thaal', 'raa', 'zaay', 'waaw']);

const CATEGORY_BLURB: Record<string, string> = {
  Lettres: "Les 28 lettres de l'alphabet, plus la hamza. Cliquez une lettre pour voir ses quatre formes d'écriture.",
  Tashkeel: 'Les signes vocaliques : ils ne sont pas des lettres mais donnent leur son aux consonnes.',
  'Voyelles Longues': 'Trois lettres servent aussi à allonger une voyelle brève — c’est ce qui distingue بَاب de بَبْ.',
  'Lettres spéciales': 'Ni tout à fait des lettres, ni des signes : trois graphies à connaître pour lire correctement.',
};

const Alphabet = () => {
  const [segment, setSegment] = useState<'table' | 'practice'>('table');
  const [category, setCategory] = useState('Lettres');
  const [selectedId, setSelectedId] = useState(data[0].id);

  const categories = useMemo(() => Array.from(new Set(data.map((l) => l.category))), []);
  const filtered = useMemo(() => data.filter((l) => l.category === category), [category]);
  const selected = data.find((l) => l.id === selectedId) ?? filtered[0];
  // Ce que signifie le signe employé par la romanisation, s'il en appelle un.
  const note = romanNote(selected?.transliteration ?? '');
  // Le signe nu, sans son cercle porteur, pour consulter la table.
  const marque = selected?.letter?.replace(PORTEUR, '') ?? '';

  const showsForms = selected.category === 'Lettres' || selected.category === 'Lettres spéciales';
  const isCompact = selected.category === 'Voyelles Longues' || selected.category === 'Lettres spéciales';
  const letterCount = data.filter((l) => l.category === 'Lettres' && l.id !== 'hamza').length;

  const pickCategory = (cat: string) => {
    setCategory(cat);
    const first = data.find((l) => l.category === cat);
    if (first) setSelectedId(first.id);
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="text-gradient" style={{ fontSize: 'clamp(1.8rem, 6vw, 2.4rem)' }}>
            L'alphabet et la prononciation
          </h1>
          <p style={{ color: 'var(--pk-text-secondary)', fontSize: '1.05rem' }}>
            Les {letterCount} lettres, la hamza, le tachkīl et les voyelles longues.
          </p>
        </div>

        <div style={{ display: 'flex', background: 'var(--pk-surface-solid)', padding: '0.35rem', borderRadius: '12px', border: '1px solid var(--pk-border)' }}>
          {(['table', 'practice'] as const).map((seg) => (
            <button
              key={seg}
              onClick={() => setSegment(seg)}
              style={{
                padding: '0.55rem 1.4rem', borderRadius: '8px', fontWeight: 'bold', fontSize: '0.92rem',
                background: segment === seg ? 'var(--pk-primary)' : 'transparent',
                color: segment === seg ? 'white' : 'var(--pk-text-secondary)',
                transition: 'all 0.2s ease',
              }}
            >
              {seg === 'table' ? 'Tableau' : 'Pratique'}
            </button>
          ))}
        </div>
      </div>

      {segment === 'practice' ? (
        <AlphabetGames data={data} />
      ) : (
        <>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => pickCategory(cat)}
                style={{
                  padding: '0.55rem 1.3rem', borderRadius: '50px', fontWeight: 'bold', fontSize: '0.9rem',
                  background: category === cat ? 'var(--pk-primary)' : 'var(--pk-surface)',
                  color: category === cat ? 'white' : 'var(--pk-text-secondary)',
                  border: `1px solid ${category === cat ? 'var(--pk-primary)' : 'var(--pk-border)'}`,
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          {CATEGORY_BLURB[category] && (
            <p style={{ color: 'var(--pk-text-secondary)', fontSize: '0.92rem', display: 'flex', gap: '0.5rem', alignItems: 'flex-start', margin: 0 }}>
              <Info size={16} style={{ flexShrink: 0, marginTop: '0.2rem' }} />
              <span>{CATEGORY_BLURB[category]}</span>
            </p>
          )}

          <div className="alphabet-layout">
            {/* Panneau de détail */}
            <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1.3rem', alignSelf: 'start', position: 'sticky', top: '1.5rem' }}>
              <div style={{ textAlign: 'center' }}>
                <ArabicText size={isCompact ? '4rem' : '6rem'} color="var(--pk-primary)" noRoman block>
                  {selected.letter}
                </ArabicText>
                <div className="row" style={{ justifyContent: 'center', marginTop: '0.4rem' }}>
                  <h2 style={{ fontSize: '1.7rem', margin: 0 }}>{selected.name}</h2>
                  <SpeakButton text={selected.nameArabic} withSlow label={selected.name} />
                </div>
                <dl className="letter-facts">
                  <div>
                    <dt>Se prononce</dt>
                    <dd>{selected.pronunciation}</dd>
                  </div>
                  <div>
                    <dt>Se note</dt>
                    <dd>
                      <span className="roman-text roman-text--lg">{selected.transliteration}</span>
                    </dd>
                  </div>
                </dl>

                {/* Une apostrophe seule n'apprend rien : on dit laquelle et
                    pourquoi, car la convention est régulière. */}
                {note && (
                  <p className="roman-note">
                    <strong>{note.titre}</strong> — {note.detail}
                  </p>
                )}

                {/* « Ḍammatān » veut dire « deux ḍamma », mais aucune police
                    ne les dessine séparées : elles sont soudées en un seul
                    tracé. On montre donc la décomposition. */}
                {marque && MARKS[marque]?.faitDe && (
                  <p className="roman-note">
                    <strong>{MARKS[marque].nom}</strong> veut dire «&nbsp;deux{' '}
                    {MARKS[MARKS[marque].faitDe!]?.nom.toLowerCase()}&nbsp;». La police les
                    soude en un seul tracé, mais c'est bien{' '}
                    <span className="inline-marks">
                      {PORTEUR}{MARKS[marque].faitDe} + {PORTEUR}{MARKS[marque].faitDe}
                    </span>{' '}
                    que vous entendez redoublé.
                  </p>
                )}
              </div>

              {showsForms && selected.initial !== '-' && (
                <div style={{ background: 'var(--pk-surface-solid)', borderRadius: '12px', padding: '1.2rem', border: '1px solid var(--pk-border)' }}>
                  <h3 style={{ fontSize: '0.8rem', color: 'var(--pk-text-secondary)', marginBottom: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Formes d'écriture
                  </h3>
                  <div style={{ display: 'flex', justifyContent: 'space-between', textAlign: 'center', gap: '0.4rem' }}>
                    {([
                      ['Isolée', selected.isolated],
                      ['Initiale', selected.initial],
                      ['Médiane', selected.medial],
                      ['Finale', selected.final],
                    ] as const).map(([label, form]) => (
                      <div key={label} style={{ flex: 1 }}>
                        <ArabicText size="1.7rem" color="var(--pk-text-primary)" noRoman>{form}</ArabicText>
                        <br />
                        <small style={{ color: 'var(--pk-text-secondary)', fontSize: '0.72rem' }}>{label}</small>
                      </div>
                    ))}
                  </div>
                  {NON_CONNECTORS.has(selected.id) && (
                    <p style={{ fontSize: '0.8rem', color: 'var(--pk-locked)', marginTop: '0.9rem', lineHeight: 1.5 }}>
                      Lettre « rebelle » : elle ne s'attache jamais à la lettre
                      suivante, ce qui crée une coupure visuelle dans le mot.
                    </p>
                  )}
                </div>
              )}

              {selected.description && (
                <div style={{ background: 'var(--pk-surface-solid)', borderRadius: '12px', padding: '1.2rem', border: '1px solid var(--pk-border)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div>
                    <h3 style={{ fontSize: '0.8rem', color: 'var(--pk-text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Comment ça marche
                    </h3>
                    <p style={{ fontSize: '0.95rem', lineHeight: 1.65, color: 'var(--pk-text-primary)', margin: 0 }}>
                      {selected.description}
                    </p>
                  </div>
                  {selected.example && (
                    <div style={{ borderTop: '1px solid var(--pk-border)', paddingTop: '1rem' }}>
                      <h3 style={{ fontSize: '0.8rem', color: 'var(--pk-text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Exemples
                      </h3>
                      <p style={{ fontSize: '1rem', lineHeight: 2, color: 'var(--pk-text-primary)', margin: 0 }}>
                        {selected.example}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div style={{ padding: '0.8rem 1rem', border: '1px solid var(--pk-border)', borderRadius: '8px', background: 'var(--pk-surface)' }}>
                <p style={{ fontSize: '0.85rem', color: 'var(--pk-text-secondary)', margin: 0 }}>
                  <strong style={{ color: 'var(--pk-text-primary)' }}>Type :</strong> {selected.type}
                </p>
              </div>
            </div>

            {/* Grille */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isCompact
                  ? 'repeat(auto-fill, minmax(170px, 1fr))'
                  : 'repeat(auto-fill, minmax(96px, 1fr))',
                gap: '0.8rem',
                alignContent: 'start',
              }}
            >
              {filtered.map((letter) => {
                const active = selected.id === letter.id;
                return (
                  <button
                    key={letter.id}
                    onClick={() => setSelectedId(letter.id)}
                    className="hover-lift"
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                      padding: isCompact ? '1.4rem 1rem' : '1.1rem 0.6rem', borderRadius: '14px', gap: '0.2rem',
                      border: active ? '2px solid var(--pk-primary)' : '1px solid var(--pk-border)',
                      background: active ? 'var(--pk-surface-solid)' : 'var(--pk-surface)',
                      transform: active ? 'scale(1.04)' : undefined,
                      transition: 'transform 0.15s ease, border-color 0.15s ease',
                    }}
                  >
                    <ArabicText size="2.2rem" color={active ? 'var(--pk-primary)' : 'var(--pk-text-primary)'} noRoman>
                      {letter.letter}
                    </ArabicText>
                    <span style={{ fontSize: '0.8rem', color: 'var(--pk-text-secondary)', fontWeight: 'bold', textAlign: 'center' }}>
                      {letter.name}
                    </span>
                    <span className="roman-text">{letter.transliteration}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Alphabet;
