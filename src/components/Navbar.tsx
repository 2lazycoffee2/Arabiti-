import { Link, useLocation } from 'react-router-dom';
import { Book, BookOpen, Brain, Flame, GraduationCap, Edit3, Moon, Sun, Type, User } from 'lucide-react';
import { ReadingPanel } from './ReadingPanel';
import { useAppContext } from '../context/AppContext';
import { isDarkTheme } from '../utils/theme';
import { currentStreak } from '../utils/progress';
import './Navbar.css';

/* ──────────────────────────────────────────────────────────────────────────
   Navigation : colonne sur grand écran, barre haute dans une fenêtre
   scindée, barre basse sur téléphone. Les réglages de lecture restent à portée
   de main, puisqu'on en change en cours de lecture.
────────────────────────────────────────────────────────────────────────── */

/** `short` : libellé de la barre basse, où six entrées se partagent l'écran. */
const SECTIONS = [
  { path: '/lessons', icon: Book, label: 'Cours', short: 'Cours' },
  { path: '/vocabulary', icon: Brain, label: 'Vocabulaire', short: 'Mots' },
  { path: '/conjugaison', icon: Edit3, label: 'Conjugaison', short: 'Verbes' },
  { path: '/alphabet', icon: Type, label: 'Alphabet', short: 'Lettres' },
  { path: '/stories', icon: BookOpen, label: 'Histoires', short: 'Histoires' },
  { path: '/examen', icon: GraduationCap, label: 'Examens', short: 'Examens' },
];

/** La lettre ʿayn, celle qui ouvre le mot « arabe » : عَرَبِيّ. */
const Logo = () => (
  <svg viewBox="0 0 28 28" className="logo-mark" aria-hidden="true">
    <rect width="28" height="28" rx="6" fill="var(--pk-primary)" />
    <path fill="#fffdf9" transform="translate(4.2 4.2) scale(.7)" d="M14.59 26Q12.18 26 10.41 25.13Q8.65 24.27 7.69 22.66Q6.73 21.05 6.73 18.89Q6.73 15.55 9.05 13.04Q8.06 12.58 7.3 11.82Q6.55 11.06 6.18 10.23Q5.8 9.39 5.8 8.62Q5.8 7.69 6.16 6.62Q6.52 5.56 7.15 4.58Q7.78 3.61 8.56 2.96Q9.7 2 10.97 2Q12.05 2 13.23 2.71Q14.4 3.42 15.67 4.88L15.02 6.11Q14.09 5.74 13.29 5.57Q12.48 5.4 11.77 5.4Q10.69 5.4 9.84 5.63Q8.99 5.87 8 6.39Q8.09 8.06 9.13 9.18Q10.16 10.29 11.93 10.72Q13.29 9.92 14.77 9.25Q16.26 8.59 17.93 8.03Q18.27 8.53 18.27 9.61Q18.27 10.26 18.01 10.77Q17.74 11.28 17.15 11.68Q16.91 11.87 16.35 12.13Q15.79 12.39 14.96 12.73Q12.27 13.78 10.94 14.65Q9.61 15.52 8.96 16.54Q8.65 17.03 8.48 17.59Q8.31 18.14 8.31 18.7Q8.31 20.46 9.93 21.45Q11.56 22.44 14.65 22.44Q15.27 22.44 15.92 22.4Q16.57 22.35 17.25 22.26Q17.9 22.16 19.04 21.93Q20.19 21.7 21.79 21.33L22.2 22.63Q19.54 24.27 17.54 25.13Q15.55 26 14.59 26Z" />
  </svg>
);

const Navbar = () => {
  const {
    theme, toggleLightDark, userName, progress,
    showTashkeel, setShowTashkeel, showRomanization, setShowRomanization,
  } = useAppContext();
  const { pathname } = useLocation();
  const dark = isDarkTheme(theme);
  const streak = currentStreak(progress);
  const isActive = (path: string) => pathname === path || pathname.startsWith(`${path}/`);

  const link = (path: string, label: string, Icon: typeof Book, short = label, extra = '') => (
    <Link
      key={path}
      to={path}
      className={`nav-link ${extra} ${isActive(path) ? 'active' : ''}`}
      aria-current={isActive(path) ? 'page' : undefined}
      aria-label={label}
    >
      <Icon size={20} aria-hidden="true" />
      <span className="nav-link__full">{label}</span>
      <span className="nav-link__short" aria-hidden="true">{short}</span>
    </Link>
  );

  const toggles = (
    <>
      <button
        type="button"
        className={`icon-toggle ${showTashkeel ? 'is-on' : ''}`}
        onClick={() => setShowTashkeel(!showTashkeel)}
        aria-pressed={showTashkeel}
        title={showTashkeel ? 'Masquer les voyelles' : 'Afficher les voyelles'}
      >
        <b lang="ar" aria-hidden="true">{'◌َ'}</b>
        <span>Voyelles</span>
      </button>
      <button
        type="button"
        className={`icon-toggle ${showRomanization ? 'is-on' : ''}`}
        onClick={() => setShowRomanization(!showRomanization)}
        aria-pressed={showRomanization}
        title={showRomanization ? 'Masquer les lettres latines' : 'Afficher la prononciation en lettres latines'}
      >
        <b aria-hidden="true">abc</b>
        <span>Latin</span>
      </button>
      <button
        type="button"
        className="icon-toggle"
        onClick={toggleLightDark}
        title={dark ? 'Passer en clair' : 'Passer en sombre'}
        aria-label={dark ? 'Passer en clair' : 'Passer en sombre'}
      >
        {dark ? <Sun size={18} /> : <Moon size={18} />}
      </button>
    </>
  );

  return (
    <>
      <header className="mobile-header">
        <Link to="/" className="nav-logo"><Logo /> <span className="logo-text">Arabiti</span></Link>
        <div className="mobile-header__actions">
          <div className="not-on-phone mobile-header__toggles">{toggles}</div>
          <ReadingPanel />
          <Link to="/profile" className={`icon-toggle ${isActive('/profile') ? 'is-on' : ''}`} aria-label="Profil" title="Profil">
            <User size={18} />
          </Link>
        </div>
      </header>

      <nav className="navbar" aria-label="Navigation principale">
        <div className="navbar-container">
          <Link to="/" className="nav-logo desktop-only"><Logo /> <span className="logo-text">Arabiti</span></Link>
          <div className="nav-links">
            {SECTIONS.map((s) => link(s.path, s.label, s.icon, s.short))}
            {link('/profile', userName || 'Profil', User, undefined, 'desktop-only')}
          </div>
          <div className="nav-foot desktop-only">
            {streak > 1 && (
              <p className="nav-streak"><Flame size={16} aria-hidden="true" /> {streak} jours d’affilée</p>
            )}
            <div className="nav-toggles">{toggles}</div>
          </div>
        </div>
      </nav>
    </>
  );
};

export default Navbar;
