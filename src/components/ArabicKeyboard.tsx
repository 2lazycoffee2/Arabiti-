import { useEffect, useMemo, useState } from 'react';
import { Delete, Eraser, Sparkles } from 'lucide-react';

/* ──────────────────────────────────────────────────────────────────────────
   Clavier arabe à l'écran.

   Un francophone n'a pas de clavier arabe : sans ce composant, tout exercice
   de production serait impossible. La disposition suit l'ordre alphabétique
   plutôt que la disposition de saisie réelle, pour qu'on puisse trouver une
   lettre sans l'avoir apprise par cœur.
────────────────────────────────────────────────────────────────────────── */

const ROWS: string[][] = [
  ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر'],
  ['ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف'],
  ['ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي'],
  ['ء', 'أ', 'إ', 'آ', 'ؤ', 'ئ', 'ة', 'ى'],
];

/** Signes vocaliques, masqués par défaut : ils ne sont pas obligatoires. */
const HARAKAT: { sign: string; label: string }[] = [
  { sign: '\u064E', label: 'Fatḥa' },
  { sign: '\u0650', label: 'Kasra' },
  { sign: '\u064F', label: 'Ḍamma' },
  { sign: '\u0652', label: 'Soukoun' },
  { sign: '\u0651', label: 'Chadda' },
  { sign: '\u064B', label: 'Tanwīn a' },
  { sign: '\u064D', label: 'Tanwīn i' },
  { sign: '\u064C', label: 'Tanwīn u' },
];

/** Touches du clavier physique acceptées, pour qui a une disposition arabe. */
const PHYSICAL = new Set([...ROWS.flat(), ...HARAKAT.map((h) => h.sign), ' ']);

type Props = {
  value: string;
  onChange: (next: string) => void;
  /** Appelé sur Entrée ou sur le bouton de validation. */
  onSubmit?: () => void;
  disabled?: boolean;
  placeholder?: string;
  /** Désactive la ligne des voyelles (exercices de squelette consonantique). */
  hideHarakat?: boolean;
};

export const ArabicKeyboard = ({
  value, onChange, onSubmit, disabled, placeholder, hideHarakat,
}: Props) => {
  const [showHarakat, setShowHarakat] = useState(false);

  const append = (ch: string) => { if (!disabled) onChange(value + ch); };
  const backspace = () => {
    if (disabled || !value) return;
    // Retire la lettre ET les signes qu'elle porte, pour que la touche efface
    // un caractère visible et non un diacritique invisible.
    const chars = [...value];
    chars.pop();
    while (chars.length && /[\u064B-\u0652\u0670]/.test(chars[chars.length - 1])) chars.pop();
    onChange(chars.join(''));
  };

  // Un vrai clavier arabe, s'il y en a un, doit continuer de fonctionner.
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Backspace') { e.preventDefault(); backspace(); return; }
      if (e.key === 'Enter') { e.preventDefault(); onSubmit?.(); return; }
      if (PHYSICAL.has(e.key)) { e.preventDefault(); append(e.key); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const keyCount = useMemo(() => ROWS.reduce((n, r) => n + r.length, 0), []);

  return (
    <div className="kbd">
      {/* Zone de saisie */}
      <div
        className="kbd__display"
        role="textbox"
        aria-label="Votre réponse en arabe"
        aria-readonly="true"
      >
        {value ? (
          <span className="arabic-text kbd__text">{value}</span>
        ) : (
          <span className="kbd__placeholder">{placeholder ?? 'Composez le mot…'}</span>
        )}
        <span className="kbd__caret" aria-hidden="true" />
      </div>

      {!disabled && (
        <>
          {/* Lettres */}
          <div className="kbd__rows">
            {ROWS.map((row, i) => (
              <div key={i} className="kbd__row">
                {row.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    className="kbd__key"
                    onClick={() => append(ch)}
                    aria-label={`Lettre ${ch}`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            ))}
          </div>

          {/* Voyelles, repliées par défaut */}
          {!hideHarakat && (
            <div className="kbd__harakat">
              <button
                type="button"
                className="kbd__toggle"
                onClick={() => setShowHarakat((v) => !v)}
                aria-expanded={showHarakat}
              >
                <Sparkles size={14} />
                {showHarakat ? 'Masquer les voyelles' : 'Ajouter les voyelles (facultatif)'}
              </button>
              {showHarakat && (
                <div className="kbd__row kbd__row--harakat">
                  {HARAKAT.map(({ sign, label }) => (
                    <button
                      key={sign}
                      type="button"
                      className="kbd__key kbd__key--haraka"
                      onClick={() => append(sign)}
                      title={label}
                      aria-label={label}
                    >
                      <span className="arabic-text">{'\u25CC' + sign}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Commandes */}
          <div className="kbd__actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange('')} disabled={!value}>
              <Eraser size={15} /> Effacer
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={backspace} disabled={!value}>
              <Delete size={15} /> Corriger
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => append(' ')}>
              Espace
            </button>
            {onSubmit && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={onSubmit}
                disabled={!value.trim()}
                style={{ marginInlineStart: 'auto' }}
              >
                Valider
              </button>
            )}
          </div>

          <p className="kbd__hint">
            {keyCount} lettres, rangées dans l’ordre de l’alphabet. Si vous avez
            un clavier arabe, il fonctionne aussi.
          </p>
        </>
      )}
    </div>
  );
};

export default ArabicKeyboard;
