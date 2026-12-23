import { useEffect, useState } from 'react';
import { Delete } from 'lucide-react';

/* ──────────────────────────────────────────────────────────────────────────
   Clavier arabe à l'écran.

   Un francophone n'a pas de clavier arabe : sans ce composant, tout exercice
   de production serait impossible. Les lettres suivent l'ordre de l'alphabet
   plutôt que la disposition d'un vrai clavier, pour qu'on les trouve sans
   avoir appris leur place.
────────────────────────────────────────────────────────────────────────── */

/** Neuf touches par rangée : assez larges pour le pouce sur un téléphone. */
const KEYS = [
  'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ',
  'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع',
  'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و',
  'ي', 'ء', 'أ', 'إ', 'آ', 'ؤ', 'ئ', 'ة', 'ى',
];

/** Signes de vocalisation, repliés par défaut : ils ne sont pas obligatoires. */
const MARKS: { sign: string; label: string }[] = [
  { sign: '\u064E', label: 'fatḥa' },
  { sign: '\u0650', label: 'kasra' },
  { sign: '\u064F', label: 'ḍamma' },
  { sign: '\u0652', label: 'sukūn' },
  { sign: '\u0651', label: 'shadda' },
  { sign: '\u064B', label: 'fatḥatān' },
  { sign: '\u064D', label: 'kasratān' },
  { sign: '\u064C', label: 'ḍammatān' },
];

const TYPED = new Set([...KEYS, ...MARKS.map((m) => m.sign), ' ']);
const COMBINING = /[\u064B-\u0652\u0670]/;

/** Efface une lettre visible avec les signes qu'elle porte, jamais un signe
 *  invisible seul, sauf si l'élève vient justement de le poser. */
const eraseLast = (value: string, marksShown: boolean) => {
  const chars = [...value];
  const last = chars.pop();
  if (last && COMBINING.test(last) && !marksShown) {
    while (chars.length && COMBINING.test(chars[chars.length - 1])) chars.pop();
    chars.pop();
  }
  return chars.join('');
};

type Props = {
  value: string;
  onChange: (next: string) => void;
  /** Appelé sur la touche Entrée. Le bouton de validation est à la charge de l'écran. */
  onSubmit?: () => void;
  placeholder?: string;
  /** Zone de saisie plus haute, pour une phrase entière. */
  tall?: boolean;
};

export const ArabicKeyboard = ({ value, onChange, onSubmit, placeholder, tall }: Props) => {
  const [marks, setMarks] = useState(false);

  const append = (ch: string) => onChange(value + ch);
  const erase = () => { if (value) onChange(eraseLast(value, marks)); };

  // Un vrai clavier arabe, s'il y en a un, doit continuer de fonctionner.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Backspace') { e.preventDefault(); erase(); return; }
      if (e.key === 'Enter' && onSubmit) { e.preventDefault(); onSubmit(); return; }
      if (TYPED.has(e.key)) { e.preventDefault(); append(e.key); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="kbd">
      <div
        className={`kbd__display ${tall ? 'kbd__display--tall' : ''} ${value ? 'is-filled' : ''}`}
        role="textbox"
        aria-label="Votre réponse en arabe"
        aria-readonly="true"
        dir="rtl"
      >
        {value
          ? <span className="arabic-text kbd__text">{value}<i className="kbd__caret" aria-hidden="true" /></span>
          : <span className="kbd__placeholder" dir="ltr">{placeholder ?? 'Votre réponse en arabe'}</span>}
      </div>

      <div className="kbd__keys" dir="rtl">
        {KEYS.map((ch) => (
          <button key={ch} type="button" className="kbd__key" onClick={() => append(ch)} aria-label={`Lettre ${ch}`}>
            {ch}
          </button>
        ))}
      </div>

      {marks && (
        <div className="kbd__keys kbd__keys--marks" dir="rtl">
          {MARKS.map(({ sign, label }) => (
            <button key={sign} type="button" className="kbd__key" onClick={() => append(sign)} title={label} aria-label={label}>
              {'\u25CC' + sign}
            </button>
          ))}
        </div>
      )}

      <div className="kbd__actions">
        <button type="button" className="btn btn--ghost" onClick={() => setMarks((v) => !v)} aria-pressed={marks}>
          {marks ? 'Sans voyelles' : 'Voyelles'}
        </button>
        <button type="button" className="btn btn--soft kbd__space" onClick={() => append(' ')}>Espace</button>
        <button type="button" className="btn btn--ghost" onClick={erase} disabled={!value} aria-label="Effacer la dernière lettre">
          <Delete size={18} />
        </button>
      </div>
    </div>
  );
};

export default ArabicKeyboard;
