import { Link, useLocation } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { isDarkTheme } from '../utils/theme';
import { currentStreak } from '../utils/progress';
import {
  Languages, Book, BookOpen, Brain, Type, Edit3,
  Sun, Moon, User, Eye, EyeOff, Flame, Zap,
} from 'lucide-react';
import './Navbar.css';

/* ──────────────────────────────────────────────────────────────────────────
   Navigation.

   Trois changements d'usage :
   - la barre mobile ne porte plus six entrées serrées : le profil remonte
     dans l'en-tête, ce qui laisse respirer les cinq sections d'étude ;
   - les réglages de lecture deviennent deux icônes compactes au lieu de deux
     boutons pleine largeur qui mangeaient la colonne ;
   - la série et les XP sont visibles en permanence, pas seulement au profil.
────────────────────────────────────────────────────────────────────────── */

const SECTIONS = [
  { path: '/lessons', icon: Book, label: 'Cours' },
  { path: '/vocabulary', icon: Brain, label: 'Vocabulaire' },
  { path: '/conjugaison', icon: Edit3, label: 'Conjugaison' },
  { path: '/alphabet', icon: Type, label: 'Alphabet' },
  { path: '/stories', icon: BookOpen, label: 'Histoires' },
];

const Navbar = () => {
  const {
    theme, toggleLightDark, userName, progress,
    showTashkeel, setShowTashkeel,
    showRomanization, setShowRomanization,
  } = useAppContext();
  const { pathname } = useLocation();

  const dark = isDarkTheme(theme);
  const streak = currentStreak(progress);
  const isActive = (path: string) => pathname === path || pathname.startsWith(path + '/');

  const readingToggles = (
    <>
      <button
        className={`icon-toggle ${showTashkeel ? 'is-on' : ''}`}
        onClick={() => setShowTashkeel(!showTashkeel)}
        aria-pressed={showTashkeel}
        title={showTashkeel ? 'Masquer les voyelles (tachkīl)' : 'Afficher les voyelles (tachkīl)'}
      >
        {showTashkeel ? <Eye size={17} /> : <EyeOff size={17} />}
        <span className="icon-toggle__tag">َ</span>
      </button>
      <button
        className={`icon-toggle ${showRomanization ? 'is-on' : ''}`}
        onClick={() => setShowRomanization(!showRomanization)}
        aria-pressed={showRomanization}
        title={showRomanization ? 'Masquer la romanisation' : 'Afficher la romanisation'}
      >
        <span className="icon-toggle__tag icon-toggle__tag--latin">aā</span>
      </button>
      <button
        className="icon-toggle"
        onClick={toggleLightDark}
        title={dark ? 'Passer en clair' : 'Passer en sombre'}
        aria-label={dark ? 'Passer en clair' : 'Passer en sombre'}
      >
        {dark ? <Sun size={17} /> : <Moon size={17} />}
      </button>
    </>
  );

  return (
    <>
      {/* ── En-tête mobile ─────────────────────────────────────────────── */}
      <header className="mobile-header">
        <Link to="/" className="nav-logo">
          <Languages className="logo-icon" />
          <span className="logo-text">Arabiti</span>
        </Link>
        <div className="mobile-header__actions">
          {readingToggles}
          <Link
            to="/profile"
            className={`icon-toggle ${isActive('/profile') ? 'is-on' : ''}`}
            title={userName ? `Profil de ${userName}` : 'Profil'}
            aria-label="Profil"
          >
            <User size={17} />
          </Link>
        </div>
      </header>

      {/* ── Barre latérale (bureau) / barre basse (mobile) ─────────────── */}
      <nav className="navbar" aria-label="Navigation principale">
        <div className="navbar-container">
          <Link to="/" className="nav-logo desktop-only">
            <Languages className="logo-icon" />
            <span className="logo-text">Arabiti</span>
          </Link>

          <div className="nav-links">
            {SECTIONS.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`nav-link ${isActive(item.path) ? 'active' : ''}`}
                aria-current={isActive(item.path) ? 'page' : undefined}
              >
                <item.icon size={21} />
                <span>{item.label}</span>
              </Link>
            ))}
            <Link
              to="/profile"
              className={`nav-link desktop-only ${isActive('/profile') ? 'active' : ''}`}
              aria-current={isActive('/profile') ? 'page' : undefined}
            >
              <User size={21} />
              <span>{userName || 'Profil'}</span>
            </Link>
          </div>

          <div className="nav-foot desktop-only">
            {/* Deux chiffres suffisent à savoir où l'on en est. */}
            <div className="nav-stats">
              <span className="nav-stat" title={`${streak} jour${streak > 1 ? 's' : ''} d’affilée`}>
                <Flame size={14} /> {streak}
              </span>
              <span className="nav-stat" title={`${progress.xp} XP cumulés`}>
                <Zap size={14} /> {progress.xp}
              </span>
            </div>
            <div className="nav-toggles">{readingToggles}</div>
          </div>
        </div>
      </nav>
    </>
  );
};

export default Navbar;
