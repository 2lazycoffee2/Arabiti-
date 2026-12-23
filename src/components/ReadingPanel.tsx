import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { isDarkTheme } from '../utils/theme';
import './ReadingPanel.css';

/**
 * Réglages de lecture sur téléphone. Deux pictogrammes n'y suffisaient pas :
 * personne ne devine qu'un « a » couché cache les voyelles. Un seul bouton,
 * qui dit ce qu'il fait, et des réglages en toutes lettres avec un exemple.
 */
export const ReadingPanel = () => {
  const {
    showTashkeel, setShowTashkeel, showRomanization, setShowRomanization, theme, toggleLightDark,
  } = useAppContext();
  const { pathname } = useLocation();
  const [openOn, setOpenOn] = useState<string | null>(null);
  // Changer de page referme le panneau.
  const open = openOn === pathname;
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpenOn(null);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpenOn(null);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div className="reading" ref={root}>
      <button
        ref={button}
        type="button"
        className={`icon-toggle reading__button ${open ? 'is-on' : ''}`}
        aria-expanded={open}
        aria-controls="reading-panel"
        onClick={() => setOpenOn(open ? null : pathname)}
      >
        <SlidersHorizontal size={16} aria-hidden="true" /> Affichage
      </button>
      {open && (
        <div className="reading__panel" id="reading-panel">
          <label>
            <input type="checkbox" checked={showTashkeel} onChange={(e) => setShowTashkeel(e.target.checked)} />
            <span>Voyelles<small>Les petits signes au-dessus et au-dessous des lettres</small></span>
            <b className="arabic-text" lang="ar" dir="rtl" aria-hidden="true">{showTashkeel ? 'كِتَاب' : 'كتاب'}</b>
          </label>
          <label>
            <input type="checkbox" checked={showRomanization} onChange={(e) => setShowRomanization(e.target.checked)} />
            <span>Lettres latines<small>La prononciation écrite avec notre alphabet</small></span>
            <b className="roman-text" aria-hidden="true">{showRomanization ? 'kitāb' : ''}</b>
          </label>
          <label>
            <input type="checkbox" checked={isDarkTheme(theme)} onChange={toggleLightDark} />
            <span>Fond sombre</span>
          </label>
        </div>
      )}
    </div>
  );
};
